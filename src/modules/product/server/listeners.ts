import { and, eq, inArray } from 'drizzle-orm';
import { registerCatalogSource } from '@/server/catalog';
import { db } from '@/server/databases/client';
import { productRepository } from './repository';
import { ProductsTable } from './schema';

const MAX_OPTIONS = 500;

registerCatalogSource({
	key: 'product',
	label: 'Products and services',
	async options() {
		const products = await productRepository.findAll({ limit: MAX_OPTIONS });

		return products.filter((product) => product.is_active).map((product) => ({ id: product.id, label: product.name }));
	},
	// Only these columns reach the public site: no SKU, company or audit fields
	resolve: (ids) =>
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
			.where(and(inArray(ProductsTable.id, ids), eq(ProductsTable.is_active, true))),
});
