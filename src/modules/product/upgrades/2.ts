import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';

/**
 * Version 2: a product picks its unit from the `uoms` table.
 * Every distinct unit text already on a product becomes a unit (matched to an existing one by name,
 * ignoring case), and the product is linked to it. The `unit` text stays as the name snapshot.
 * Harmless on a database without products.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	await tx.execute(sql`
		INSERT INTO uoms (name)
		SELECT DISTINCT ON (lower(btrim(unit))) btrim(unit)
		FROM products
		WHERE unit_id IS NULL AND btrim(coalesce(unit, '')) <> ''
			AND NOT EXISTS (SELECT 1 FROM uoms WHERE lower(uoms.name) = lower(btrim(products.unit)))
		ON CONFLICT DO NOTHING
	`);

	await tx.execute(sql`
		UPDATE products
		SET unit_id = uoms.id, unit = uoms.name
		FROM uoms
		WHERE products.unit_id IS NULL AND lower(uoms.name) = lower(btrim(products.unit))
	`);
};

export default upgrade;
