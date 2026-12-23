import { and, count, eq, ilike, or } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { companyScope } from '@/modules/company/server/public';
import { db } from '@/server/databases/client';
import { clearMediaUsage, replaceMediaUsage } from '@/server/media-usage';
import type { TProductType } from '../contracts';
import { PRODUCT_SOURCE, photoUsage } from './media-usage';
import { ProductsTable, type TSelectProduct, type TInsertProduct } from './schema';

// Products of the company being worked in, plus the shared ones (no company)
const scope = async () => companyScope(ProductsTable.company_id, { shared: true });

async function buildFilter(search?: string, type?: TProductType) {
	const keyword = search ? `%${search}%` : undefined;
	const match = keyword ? or(ilike(ProductsTable.name, keyword), ilike(ProductsTable.sku, keyword)) : undefined;

	return and(await scope(), match, type ? eq(ProductsTable.type, type) : undefined);
}

export class ProductRepository {
	/**
	 * Find all products with pagination and search, newest first
	 */
	async findAll(options?: { page?: number; limit?: number; search?: string; type?: TProductType }) {
		const { page = 1, limit = 10, search, type } = options || {};

		return db.query.ProductsTable.findMany({
			where: await buildFilter(search, type),
			with: { category: true },
			orderBy: (products, { desc }) => [desc(products.created_at)],
			limit,
			offset: (page - 1) * limit,
		});
	}

	async findById(id: string) {
		return db.query.ProductsTable.findFirst({
			where: and(eq(ProductsTable.id, id), await scope()),
			with: { category: true },
		});
	}

	async findBySku(sku: string): Promise<TSelectProduct | undefined> {
		const [product] = await db.select().from(ProductsTable).where(eq(ProductsTable.sku, sku)).limit(1);

		return product;
	}

	async create(data: TInsertProduct): Promise<TSelectProduct> {
		return db.transaction(async (tx) => {
			const [product] = await tx.insert(ProductsTable).values(data).returning();
			await recordAudit(tx, { entity: 'product', entityId: product.id, action: 'create', companyId: product.company_id, after: product });
			await replaceMediaUsage({ type: PRODUCT_SOURCE, id: product.id }, photoUsage(product.image_url), tx);

			return product;
		});
	}

	async update(id: string, data: Partial<TInsertProduct>): Promise<TSelectProduct | undefined> {
		return db.transaction(async (tx) => {
			const [before] = await tx.select().from(ProductsTable).where(eq(ProductsTable.id, id)).for('update');
			const [product] = await tx
				.update(ProductsTable)
				.set({ ...data, updated_at: new Date().toISOString() })
				.where(eq(ProductsTable.id, id))
				.returning();
			if (before && product) await recordAudit(tx, { entity: 'product', entityId: id, action: 'update', companyId: product.company_id, before, after: product });
			// Left out means unchanged, so the photo is only looked at when it was part of the change
			if (product && data.image_url !== undefined) await replaceMediaUsage({ type: PRODUCT_SOURCE, id }, photoUsage(product.image_url), tx);

			return product;
		});
	}

	async delete(id: string): Promise<boolean> {
		return db.transaction(async (tx) => {
			await clearMediaUsage({ type: PRODUCT_SOURCE, id }, tx);
			const [product] = await tx.delete(ProductsTable).where(eq(ProductsTable.id, id)).returning();
			if (product) await recordAudit(tx, { entity: 'product', entityId: id, action: 'delete', companyId: product.company_id, before: product });

			return !!product;
		});
	}

	async count(search?: string, type?: TProductType): Promise<number> {
		const [result] = await db.select({ total: count() }).from(ProductsTable).where(await buildFilter(search, type));

		return result.total;
	}
}

export const productRepository = new ProductRepository();
