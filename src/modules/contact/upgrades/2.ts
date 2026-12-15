import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';

/**
 * Version 2: the `customer` module became `contact`.
 * Roles keep their access: menu.customer.* permissions become menu.contact.*, and the old
 * module's version record goes away. Harmless on a database that never had the old names.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	for (const action of ['view', 'manage']) {
		const from = `menu.customer.${action}`;
		const to = `menu.contact.${action}`;

		// db:sync-permissions may already have created the new one: then move the role links over
		await tx.execute(sql`
			INSERT INTO permissions (name)
			SELECT ${to} WHERE EXISTS (SELECT 1 FROM permissions WHERE name = ${from})
			ON CONFLICT (name) DO NOTHING
		`);
		await tx.execute(sql`
			INSERT INTO permission_role_links (permission_id, role_id)
			SELECT created.id, link.role_id
			FROM permission_role_links link
			JOIN permissions old ON old.id = link.permission_id AND old.name = ${from}
			JOIN permissions created ON created.name = ${to}
			ON CONFLICT DO NOTHING
		`);
		await tx.execute(sql`DELETE FROM permissions WHERE name = ${from}`);
	}

	await tx.execute(sql`DELETE FROM module_versions WHERE module = 'customer'`);
};

export default upgrade;
