import { and, asc, count, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { db } from '@/server/databases/client';
import { companyScope } from '@/modules/company/server/public';
import { TaxesTable, type TInsertTax } from './schema';

// Taxes of the company being worked in, plus the shared ones (no company)
const scope = () => companyScope(TaxesTable.company_id, { shared: true });

async function buildFilter(search?: string) {
	const keyword = search ? `%${search}%` : undefined;

	return and(await scope(), keyword ? or(ilike(TaxesTable.name, keyword), ilike(TaxesTable.description, keyword)) : undefined);
}

type TTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** At most one default per company, and one among the shared: a new default replaces the old one */
async function keepOneDefault(tx: TTx, tax: { id: string; company_id: string | null; is_default: boolean }) {
	if (!tax.is_default) return;

	await tx
		.update(TaxesTable)
		.set({ is_default: false })
		.where(and(ne(TaxesTable.id, tax.id), sql`${TaxesTable.company_id} is not distinct from ${tax.company_id}`));
}

export const taxRepository = {
	/** Newest first */
	async findAll({ page = 1, limit = 10, search }: { page?: number; limit?: number; search?: string } = {}) {
		return db
			.select()
			.from(TaxesTable)
			.where(await buildFilter(search))
			.orderBy(desc(TaxesTable.created_at))
			.limit(limit)
			.offset((page - 1) * limit);
	},

	async count(search?: string) {
		const [result] = await db.select({ total: count() }).from(TaxesTable).where(await buildFilter(search));

		return result.total;
	},

	async findById(id: string) {
		const [row] = await db.select().from(TaxesTable).where(and(eq(TaxesTable.id, id), await scope())).limit(1);

		return row;
	},

	/** The taxes an invoice can pick from: active ones, the default first */
	async findOptions() {
		return db
			.select({ id: TaxesTable.id, name: TaxesTable.name, rate: TaxesTable.rate, is_default: TaxesTable.is_default })
			.from(TaxesTable)
			.where(and(eq(TaxesTable.is_active, true), await scope()))
			.orderBy(desc(TaxesTable.is_default), asc(TaxesTable.name));
	},

	async create(data: TInsertTax) {
		return db.transaction(async (tx) => {
			const [row] = await tx.insert(TaxesTable).values(data).returning();
			await keepOneDefault(tx, row);
			await recordAudit(tx, { entity: 'tax', entityId: row.id, action: 'create', companyId: row.company_id, after: row });

			return row;
		});
	},

	async update(id: string, data: Partial<TInsertTax>) {
		return db.transaction(async (tx) => {
			const [before] = await tx.select().from(TaxesTable).where(eq(TaxesTable.id, id)).for('update');
			const [row] = await tx
				.update(TaxesTable)
				.set({ ...data, updated_at: new Date().toISOString() })
				.where(eq(TaxesTable.id, id))
				.returning();
			if (row) await keepOneDefault(tx, row);
			if (before && row) await recordAudit(tx, { entity: 'tax', entityId: id, action: 'update', companyId: row.company_id, before, after: row });

			return row;
		});
	},

	async delete(id: string) {
		await db.transaction(async (tx) => {
			const [row] = await tx.delete(TaxesTable).where(eq(TaxesTable.id, id)).returning();
			if (row) await recordAudit(tx, { entity: 'tax', entityId: id, action: 'delete', companyId: row.company_id, before: row });
		});
	},
};
