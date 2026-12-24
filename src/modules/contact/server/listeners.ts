import { eq } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { AuthError } from '@/server/errors';
import { leadCaptured } from '@/server/lead-events';
import { permissionRepository } from '@/server/repositories';
import { currentCompanyId } from '@/server/request-company';
import { ContactsTable } from './schema';

// Loaded at start-up (see _generated/routes). Whoever collects leads, such as a form on the website, can ask for one to be kept as a contact
leadCaptured.on('contact', async (tx, { lead, actor, saved }) => {
	const mayAdd = actor.isAdmin || (await permissionRepository.userHasPermission(actor.id, 'menu.contact.manage', await currentCompanyId(actor.id, false)));
	if (!mayAdd) throw AuthError.forbidden();

	// An address belongs to one contact: the one that is there is kept as it is, since it may hold more than the lead knows
	const email = lead.email?.trim().toLowerCase() || null;
	if (email) {
		const [existing] = await tx.select({ id: ContactsTable.id }).from(ContactsTable).where(eq(ContactsTable.email, email)).limit(1);
		if (existing) {
			saved.contactId = existing.id;
			saved.existing = true;

			return;
		}
	}

	const [contact] = await tx
		.insert(ContactsTable)
		.values({ name: lead.name.trim(), email, phone: lead.phone?.trim() || null, notes: `From ${lead.source}.`, is_customer: true, created_by: actor.id })
		.returning();
	await recordAudit(tx, { entity: 'contact', entityId: contact.id, action: 'create', companyId: contact.company_id, after: contact });
	saved.contactId = contact.id;
	saved.existing = false;
});
