import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';

/**
 * Version 2: a rental item is a product.
 * An item without one is linked to the product of the same name and company that no other item uses,
 * otherwise to a new product (price 0: the daily rate stays on the item). Harmless without items.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const rows = await tx.execute<{ id: string; name: string; company_id: string | null }>(
		sql`SELECT id, name, company_id FROM rental_units WHERE product_id IS NULL AND name IS NOT NULL ORDER BY created_at`,
	);

	for (const unit of rows) {
		const found = await tx.execute<{ id: string }>(sql`
			SELECT id FROM products
			WHERE lower(name) = lower(${unit.name}) AND company_id IS NOT DISTINCT FROM ${unit.company_id}
				AND NOT EXISTS (SELECT 1 FROM rental_units WHERE rental_units.product_id = products.id)
			ORDER BY created_at
			LIMIT 1
		`);
		const product =
			found[0] ??
			(
				await tx.execute<{ id: string }>(sql`
					INSERT INTO products (name, type, company_id)
					VALUES (${unit.name}, 'product', ${unit.company_id})
					RETURNING id
				`)
			)[0];

		await tx.execute(sql`UPDATE rental_units SET product_id = ${product.id} WHERE id = ${unit.id}`);
	}
};

export default upgrade;
