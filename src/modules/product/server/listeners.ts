import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { registerCatalogSource } from '@/server/catalog';
import { db } from '@/server/databases/client';
import type { TProductType } from '../contracts';
import { productRepository } from './repository';
import { ProductsTable } from './schema';

const MAX_OPTIONS = 500;

/** Active and switched on for the website; anything else stays out of public reach */
const shown = (where: SQL, type?: TProductType) =>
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
		.where(and(where, eq(ProductsTable.is_active, true), eq(ProductsTable.show_on_website, true), type ? eq(ProductsTable.type, type) : undefined));

// Only the columns above reach the public site: no SKU, company or audit fields
const offer = (key: string, label: string, type?: TProductType) =>
	registerCatalogSource({
		key,
		label,
		async options() {
			const products = await productRepository.findAll({ limit: MAX_OPTIONS, type });

			return products.filter((product) => product.is_active && product.show_on_website).map((product) => ({ id: product.id, label: product.name }));
		},
		resolve: (ids) => shown(inArray(ProductsTable.id, ids), type),
		async find(id) {
			const [item] = await shown(eq(ProductsTable.id, id), type);

			return item ?? null;
		},
		listed: () =>
			db
				.select({ id: ProductsTable.id, updated_at: ProductsTable.updated_at })
				.from(ProductsTable)
				.where(and(eq(ProductsTable.is_active, true), eq(ProductsTable.show_on_website, true), type ? eq(ProductsTable.type, type) : undefined)),
	});

offer('product', 'Products and services');
offer('service', 'Services', 'service');
