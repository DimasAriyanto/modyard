import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { ProductsTable } from '@/modules/product/server/public';
import { registerCatalogSource } from '@/server/catalog';
import { db } from '@/server/databases/client';
import { RentalUnitsTable } from './schema';

/**
 * A rental item shows the product's name, description and photo, and its own daily rate.
 * It is public when the item is active and its product is active and switched on for the website.
 */
const shown = (where: SQL) =>
	db
		.select({
			id: RentalUnitsTable.id,
			name: ProductsTable.name,
			description: ProductsTable.description,
			price: RentalUnitsTable.daily_rate,
			image_url: ProductsTable.image_url,
		})
		.from(RentalUnitsTable)
		.innerJoin(ProductsTable, eq(ProductsTable.id, RentalUnitsTable.product_id))
		.where(and(where, eq(RentalUnitsTable.is_active, true), eq(ProductsTable.is_active, true), eq(ProductsTable.show_on_website, true)))
		.then((rows) => rows.map((row) => ({ ...row, unit: 'day' })));

registerCatalogSource({
	key: 'rental',
	label: 'Rental items',
	async options() {
		const items = await shown(eq(RentalUnitsTable.is_active, true));

		return items.map((item) => ({ id: item.id, label: item.name }));
	},
	resolve: (ids) => shown(inArray(RentalUnitsTable.id, ids)),
	async find(id) {
		const [item] = await shown(eq(RentalUnitsTable.id, id));

		return item ?? null;
	},
	listed: () =>
		db
			.select({ id: RentalUnitsTable.id, updated_at: RentalUnitsTable.updated_at })
			.from(RentalUnitsTable)
			.innerJoin(ProductsTable, eq(ProductsTable.id, RentalUnitsTable.product_id))
			.where(and(eq(RentalUnitsTable.is_active, true), eq(ProductsTable.is_active, true), eq(ProductsTable.show_on_website, true))),
});
