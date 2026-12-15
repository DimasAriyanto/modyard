import { alias } from 'drizzle-orm/pg-core';
import { asc, count, desc, eq, getTableColumns, ilike, or } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { db } from '@/server/databases/client';
import { UomsTable, type TInsertUom } from './schema';

const Base = alias(UomsTable, 'base');

function buildFilter(search?: string) {
	if (!search) return undefined;

	const keyword = `%${search}%`;

	return or(ilike(UomsTable.name, keyword), ilike(UomsTable.description, keyword));
}

const withBase = () =>
	db
		.select({ ...getTableColumns(UomsTable), base_name: Base.name })
		.from(UomsTable)
		.leftJoin(Base, eq(Base.id, UomsTable.base_id));

export const uomRepository = {
	/** Newest first */
	findAll({ page = 1, limit = 10, search }: { page?: number; limit?: number; search?: string } = {}) {
		return withBase()
			.where(buildFilter(search))
			.orderBy(desc(UomsTable.created_at))
			.limit(limit)
			.offset((page - 1) * limit);
	},

	async count(search?: string) {
		const [result] = await db.select({ total: count() }).from(UomsTable).where(buildFilter(search));

		return result.total;
	},

	async findById(id: string) {
		const [row] = await withBase().where(eq(UomsTable.id, id)).limit(1);

		return row;
	},

	async findByName(name: string) {
		const [row] = await db.select().from(UomsTable).where(eq(UomsTable.name, name)).limit(1);

		return row;
	},

	/** The units a product can pick from: the active ones, by name */
	findOptions() {
		return db.select({ id: UomsTable.id, name: UomsTable.name }).from(UomsTable).where(eq(UomsTable.is_active, true)).orderBy(asc(UomsTable.name));
	},

	async countMultiplesOf(id: string): Promise<number> {
		const [result] = await db.select({ total: count() }).from(UomsTable).where(eq(UomsTable.base_id, id));

		return result.total;
	},

	async create(data: TInsertUom) {
		return db.transaction(async (tx) => {
			const [row] = await tx.insert(UomsTable).values(data).returning();
			await recordAudit(tx, { entity: 'uom', entityId: row.id, action: 'create', after: row });

			return row;
		});
	},

	async update(id: string, data: Partial<TInsertUom>) {
		return db.transaction(async (tx) => {
			const [before] = await tx.select().from(UomsTable).where(eq(UomsTable.id, id)).for('update');
			const [row] = await tx
				.update(UomsTable)
				.set({ ...data, updated_at: new Date().toISOString() })
				.where(eq(UomsTable.id, id))
				.returning();
			if (before && row) await recordAudit(tx, { entity: 'uom', entityId: id, action: 'update', before, after: row });

			return row;
		});
	},

	async delete(id: string) {
		await db.transaction(async (tx) => {
			const [row] = await tx.delete(UomsTable).where(eq(UomsTable.id, id)).returning();
			if (row) await recordAudit(tx, { entity: 'uom', entityId: id, action: 'delete', before: row });
		});
	},
};
