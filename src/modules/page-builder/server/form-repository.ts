import { and, asc, count, desc, eq, getTableColumns, isNull } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import { db } from '@/server/databases/client';
import type { TAnswer } from '../form-contracts';
import { FormsTable, FormSubmissionsTable } from './schema';

type TInsertForm = typeof FormsTable.$inferInsert;

const AUDITED = ['name', 'locale', 'notify_email', 'is_active'] as const;

export const formRepository = {
	findAll() {
		return db
			.select({ ...getTableColumns(FormsTable), submissions: count(FormSubmissionsTable.id) })
			.from(FormsTable)
			.leftJoin(FormSubmissionsTable, eq(FormSubmissionsTable.form_id, FormsTable.id))
			.groupBy(FormsTable.id)
			.orderBy(asc(FormsTable.name));
	},

	async findById(id: string) {
		const [form] = await db.select().from(FormsTable).where(eq(FormsTable.id, id)).limit(1);

		return form;
	},

	create(data: TInsertForm) {
		return db.transaction(async (tx) => {
			const [form] = await tx.insert(FormsTable).values(data).returning();
			await recordAudit(tx, { entity: 'form', entityId: form.id, action: 'create', after: form, fields: AUDITED });

			return form;
		});
	},

	update(id: string, data: Partial<TInsertForm>) {
		return db.transaction(async (tx) => {
			const [before] = await tx.select().from(FormsTable).where(eq(FormsTable.id, id));
			const [form] = await tx.update(FormsTable).set({ ...data, updated_at: new Date().toISOString() }).where(eq(FormsTable.id, id)).returning();
			await recordAudit(tx, { entity: 'form', entityId: id, action: 'update', before, after: form });

			return form;
		});
	},

	delete(id: string) {
		return db.transaction(async (tx) => {
			const [before] = await tx.delete(FormsTable).where(eq(FormsTable.id, id)).returning();
			if (before) await recordAudit(tx, { entity: 'form', entityId: id, action: 'delete', before, fields: AUDITED });
		});
	},

	async countSubmissions(formId: string) {
		const [row] = await db.select({ total: count() }).from(FormSubmissionsTable).where(eq(FormSubmissionsTable.form_id, formId));

		return row.total;
	},

	async addSubmission(data: { form_id: string; answers: TAnswer[]; page: string | null }) {
		await db.insert(FormSubmissionsTable).values(data);
	},

	async findSubmissions({ page, limit, formId, unread }: { page: number; limit: number; formId?: string; unread?: boolean }) {
		const where = and(formId ? eq(FormSubmissionsTable.form_id, formId) : undefined, unread ? isNull(FormSubmissionsTable.read_at) : undefined);
		const [rows, [{ total }]] = await Promise.all([
			db
				.select({ ...getTableColumns(FormSubmissionsTable), form_name: FormsTable.name })
				.from(FormSubmissionsTable)
				.innerJoin(FormsTable, eq(FormsTable.id, FormSubmissionsTable.form_id))
				.where(where)
				.orderBy(desc(FormSubmissionsTable.created_at))
				.limit(limit)
				.offset((page - 1) * limit),
			db.select({ total: count() }).from(FormSubmissionsTable).where(where),
		]);

		return { rows, total };
	},

	async countUnread() {
		const [row] = await db.select({ total: count() }).from(FormSubmissionsTable).where(isNull(FormSubmissionsTable.read_at));

		return row.total;
	},

	async setRead(id: string, read: boolean) {
		const [row] = await db
			.update(FormSubmissionsTable)
			.set({ read_at: read ? new Date().toISOString() : null })
			.where(eq(FormSubmissionsTable.id, id))
			.returning({ id: FormSubmissionsTable.id });

		return !!row;
	},

	deleteSubmission(id: string) {
		return db.transaction(async (tx) => {
			const [row] = await tx.delete(FormSubmissionsTable).where(eq(FormSubmissionsTable.id, id)).returning();
			// The answers are personal data, so only the fact is logged
			if (row) await recordAudit(tx, { entity: 'form_submission', entityId: id, action: 'delete', before: { form_id: row.form_id } });

			return !!row;
		});
	},
};
