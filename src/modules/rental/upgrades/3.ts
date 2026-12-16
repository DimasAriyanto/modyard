import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';
import linkProducts from './2';

/**
 * Version 3: name and description of a rental item come from its product.
 * Items that lost their product are linked again, and an item's description moves to a product
 * that has none. The old columns keep their values. Harmless without items.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	await linkProducts(tx);

	await tx.execute(sql`
		UPDATE products
		SET description = rental_units.description
		FROM rental_units
		WHERE rental_units.product_id = products.id
			AND btrim(coalesce(rental_units.description, '')) <> ''
			AND btrim(coalesce(products.description, '')) = ''
	`);
};

export default upgrade;
