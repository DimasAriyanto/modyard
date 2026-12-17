import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { registerCatalogSource } from '@/server/catalog';
import { db } from '@/server/databases/client';
import { productRepository } from './repository';
import { ProductsTable } from './schema';

const MAX_OPTIONS = 500;

/** Active and switched on for the website; anything else stays out of public reach */
const shown = (where: SQL) =>
	db
		.select({
			id: ProductsTable.id,
			name: ProductsTable.name,
			description: ProductsTable.description,
			price: ProductsTable.price,
			unit: ProductsTable.unit,
			image_url: ProductsTable.image_url,
		})
		.from(ProductsTable)
		.where(and(where, eq(ProductsTable.is_active, true), eq(ProductsTable.show_on_website, true)));

registerCatalogSource({
	key: 'product',
	label: 'Products and services',
	async options() {
		const products = await productRepository.findAll({ limit: MAX_OPTIONS });

		return products.filter((product) => product.is_active && product.show_on_website).map((product) => ({ id: product.id, label: product.name }));
	},
	// Only these columns reach the public site: no SKU, company or audit fields
	resolve: (ids) => shown(inArray(ProductsTable.id, ids)),
	async find(id) {
		const [item] = await shown(eq(ProductsTable.id, id));

		return item ?? null;
	},
});
