import { and, asc, eq, ilike, or } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { db } from '@/server/databases/client';
import { RedirectsTable } from './schema';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];
type TInsertRedirect = typeof RedirectsTable.$inferInsert;

const AUDITED = ['locale', 'from_path', 'to_path', 'permanent', 'is_automatic'] as const;

export const redirectRepository = {
	findAll(search?: string) {
		const like = search ? `%${search.replace(/[%_\\]/g, '\\$&')}%` : null;

		return db
			.select()
			.from(RedirectsTable)
			.where(like ? or(ilike(RedirectsTable.from_path, like), ilike(RedirectsTable.to_path, like)) : undefined)
			.orderBy(asc(RedirectsTable.from_path), asc(RedirectsTable.locale));
	},

	async findById(id: string) {
		const [row] = await db.select().from(RedirectsTable).where(eq(RedirectsTable.id, id)).limit(1);

		return row;
	},

	async findFrom(locale: string, fromPath: string, executor: TExecutor = db) {
		const [row] = await executor.select().from(RedirectsTable).where(and(eq(RedirectsTable.locale, locale), eq(RedirectsTable.from_path, fromPath))).limit(1);

		return row;
	},

	async create(data: TInsertRedirect, executor: TExecutor = db) {
		const run = async (tx: TExecutor) => {
			const [row] = await tx.insert(RedirectsTable).values(data).returning();
			await recordAudit(tx, { entity: 'redirect', entityId: row.id, action: 'create', after: row, fields: AUDITED });

			return row;
		};

		return executor === db ? db.transaction(run) : run(executor);
	},

	async update(id: string, data: Partial<TInsertRedirect>, executor: TExecutor = db) {
		const run = async (tx: TExecutor) => {
			const [before] = await tx.select().from(RedirectsTable).where(eq(RedirectsTable.id, id));
			const [row] = await tx.update(RedirectsTable).set({ ...data, updated_at: new Date().toISOString() }).where(eq(RedirectsTable.id, id)).returning();
			await recordAudit(tx, { entity: 'redirect', entityId: id, action: 'update', before, after: row });

			return row;
		};

		return executor === db ? db.transaction(run) : run(executor);
	},

	async delete(id: string, executor: TExecutor = db) {
		const run = async (tx: TExecutor) => {
			const [before] = await tx.delete(RedirectsTable).where(eq(RedirectsTable.id, id)).returning();
			if (before) await recordAudit(tx, { entity: 'redirect', entityId: id, action: 'delete', before, fields: AUDITED });
		};

		return executor === db ? db.transaction(run) : run(executor);
	},

	/** Redirects in this language that lead to this address */
	findLeadingTo(locale: string, toPath: string, executor: TExecutor = db) {
		return executor.select().from(RedirectsTable).where(and(eq(RedirectsTable.locale, locale), eq(RedirectsTable.to_path, toPath)));
	},
};
