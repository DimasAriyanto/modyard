import { and, count, eq, ilike, or } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { companyScope } from '@/modules/company/server/public';
import { db } from '@/server/databases/client';
import type { TContactRole } from '../contracts';
import { ContactsTable, type TSelectContact, type TInsertContact } from './schema';

async function buildFilter(search?: string, role?: TContactRole) {
	const keyword = search ? `%${search}%` : undefined;

	return and(
		await companyScope(ContactsTable.company_id, { shared: true }),
		keyword
			? or(ilike(ContactsTable.name, keyword), ilike(ContactsTable.email, keyword), ilike(ContactsTable.phone, keyword), ilike(ContactsTable.company, keyword))
			: undefined,
		role === 'customer' ? eq(ContactsTable.is_customer, true) : undefined,
		role === 'supplier' ? eq(ContactsTable.is_supplier, true) : undefined,
	);
}

export class ContactRepository {
	/**
	 * Find all contacts with pagination and search, newest first
	 */
	async findAll(options?: { page?: number; limit?: number; search?: string; role?: TContactRole }): Promise<TSelectContact[]> {
		const { page = 1, limit = 10, search, role } = options || {};

		return db.query.ContactsTable.findMany({
			where: await buildFilter(search, role),
			orderBy: (contacts, { desc }) => [desc(contacts.created_at)],
			limit,
			offset: (page - 1) * limit,
		});
	}

	async findById(id: string): Promise<TSelectContact | undefined> {
		const [contact] = await db.select().from(ContactsTable).where(and(eq(ContactsTable.id, id), await companyScope(ContactsTable.company_id, { shared: true }))).limit(1);

		return contact;
	}

	async findByEmail(email: string): Promise<TSelectContact | undefined> {
		const [contact] = await db.select().from(ContactsTable).where(eq(ContactsTable.email, email)).limit(1);

		return contact;
	}

	async create(data: TInsertContact): Promise<TSelectContact> {
		return db.transaction(async (tx) => {
			const [contact] = await tx.insert(ContactsTable).values(data).returning();
			await recordAudit(tx, { entity: 'contact', entityId: contact.id, action: 'create', companyId: contact.company_id, after: contact });

			return contact;
		});
	}

	async update(id: string, data: Partial<TInsertContact>): Promise<TSelectContact | undefined> {
		return db.transaction(async (tx) => {
			const [before] = await tx.select().from(ContactsTable).where(eq(ContactsTable.id, id)).for('update');
			const [contact] = await tx
				.update(ContactsTable)
				.set({ ...data, updated_at: new Date().toISOString() })
				.where(eq(ContactsTable.id, id))
				.returning();
			if (before && contact) await recordAudit(tx, { entity: 'contact', entityId: id, action: 'update', companyId: contact.company_id, before, after: contact });

			return contact;
		});
	}

	async delete(id: string): Promise<boolean> {
		return db.transaction(async (tx) => {
			const [contact] = await tx.delete(ContactsTable).where(eq(ContactsTable.id, id)).returning();
			if (contact) await recordAudit(tx, { entity: 'contact', entityId: id, action: 'delete', companyId: contact.company_id, before: contact });

			return !!contact;
		});
	}

	async count(search?: string, role?: TContactRole): Promise<number> {
		const [result] = await db.select({ total: count() }).from(ContactsTable).where(await buildFilter(search, role));

		return result.total;
	}
}

export const contactRepository = new ContactRepository();
