import { and, count, eq, ilike, or } from 'drizzle-orm';
import { companyScope } from '@/modules/company/server/public';
import { db } from '@/server/databases/client';
import { ProductsTable, type TSelectProduct, type TInsertProduct } from './schema';

// Products of the company being worked in, plus the shared ones (no company)
const scope = async () => companyScope(ProductsTable.company_id, { shared: true });

async function buildFilter(search?: string) {
	const keyword = search ? `%${search}%` : undefined;
	const match = keyword ? or(ilike(ProductsTable.name, keyword), ilike(ProductsTable.sku, keyword)) : undefined;

	return and(await scope(), match);
}

export class ProductRepository {
	/**
	 * Find all products with pagination and search, newest first
	 */
	async findAll(options?: { page?: number; limit?: number; search?: string }) {
		const { page = 1, limit = 10, search } = options || {};

		return db.query.ProductsTable.findMany({
			where: await buildFilter(search),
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
		const [product] = await db.insert(ProductsTable).values(data).returning();

		return product;
	}

	async update(id: string, data: Partial<TInsertProduct>): Promise<TSelectProduct | undefined> {
		const [product] = await db
			.update(ProductsTable)
			.set({ ...data, updated_at: new Date().toISOString() })
			.where(eq(ProductsTable.id, id))
			.returning();

		return product;
	}

	async delete(id: string): Promise<boolean> {
		const result = await db.delete(ProductsTable).where(eq(ProductsTable.id, id)).returning({ id: ProductsTable.id });

		return result.length > 0;
	}

	async count(search?: string): Promise<number> {
		const [result] = await db.select({ total: count() }).from(ProductsTable).where(await buildFilter(search));

		return result.total;
	}
}

export const productRepository = new ProductRepository();
