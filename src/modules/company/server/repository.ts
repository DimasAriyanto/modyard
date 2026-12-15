import { asc, count, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { RolesTable, RoleUserTable, UsersTable } from '../../../server/databases/schemas/users.schema';
import { CompaniesTable, UserCompaniesTable, type TInsertCompany } from './schema';

function buildFilter(search?: string) {
	if (!search) return undefined;

	const keyword = `%${search}%`;

	return or(ilike(CompaniesTable.name, keyword), ilike(CompaniesTable.code, keyword), ilike(CompaniesTable.legal_name, keyword));
}

export const companyRepository = {
	/** Companies first by code, so a company sits next to its branches when codes share a prefix */
	findAll({ page = 1, limit = 10, search }: { page?: number; limit?: number; search?: string } = {}) {
		return db
			.select()
			.from(CompaniesTable)
			.where(buildFilter(search))
			.orderBy(asc(CompaniesTable.code))
			.limit(limit)
			.offset((page - 1) * limit);
	},

	/** Every company, for walking up a branch's parents. A project has tens of them, not thousands. */
	findEvery() {
		return db.select().from(CompaniesTable);
	},

	async count(search?: string) {
		const [result] = await db.select({ total: count() }).from(CompaniesTable).where(buildFilter(search));

		return result.total;
	},

	async findById(id: string) {
		const [row] = await db.select().from(CompaniesTable).where(eq(CompaniesTable.id, id)).limit(1);

		return row;
	},

	/** The oldest company that has no parent */
	async findDefaultId() {
		const [row] = await db.select({ id: CompaniesTable.id }).from(CompaniesTable).where(isNull(CompaniesTable.parent_id)).orderBy(asc(CompaniesTable.created_at)).limit(1);

		return row?.id;
	},

	async findByCode(code: string) {
		const [row] = await db.select().from(CompaniesTable).where(eq(CompaniesTable.code, code)).limit(1);

		return row;
	},

	async create(data: TInsertCompany) {
		const [row] = await db.insert(CompaniesTable).values(data).returning();

		return row;
	},

	async update(id: string, data: Partial<TInsertCompany>) {
		const [row] = await db
			.update(CompaniesTable)
			.set({ ...data, updated_at: new Date().toISOString() })
			.where(eq(CompaniesTable.id, id))
			.returning();

		return row;
	},

	async delete(id: string) {
		await db.transaction(async (tx) => {
			// Role links have no foreign key to companies, so they go with the company
			await tx.delete(RoleUserTable).where(eq(RoleUserTable.company_id, id));
			await tx.delete(CompaniesTable).where(eq(CompaniesTable.id, id));
		});
	},

	// ---- who may work in a company ----

	async findUsers(companyId: string) {
		const [users, links] = await Promise.all([
			db
				.select({ user_id: UsersTable.id, name: UsersTable.name, email: UsersTable.email, is_default: UserCompaniesTable.is_default })
				.from(UserCompaniesTable)
				.innerJoin(UsersTable, eq(UsersTable.id, UserCompaniesTable.user_id))
				.where(eq(UserCompaniesTable.company_id, companyId))
				.orderBy(asc(UsersTable.email)),
			db.select({ user_id: RoleUserTable.user_id, role_id: RoleUserTable.role_id }).from(RoleUserTable).where(eq(RoleUserTable.company_id, companyId)),
		]);

		return users.map((user) => ({ ...user, role_ids: links.filter((link) => link.user_id === user.user_id).map((link) => link.role_id) }));
	},

	async findExistingRoleIds(ids: string[]) {
		if (!ids.length) return [];
		const rows = await db.select({ id: RolesTable.id }).from(RolesTable).where(inArray(RolesTable.id, ids));

		return rows.map((row) => row.id);
	},

	findAccessOf(userId: string) {
		return db.select().from(UserCompaniesTable).where(eq(UserCompaniesTable.user_id, userId));
	},

	async findExistingUserIds(ids: string[]) {
		if (!ids.length) return [];
		const rows = await db.select({ id: UsersTable.id }).from(UsersTable).where(inArray(UsersTable.id, ids));

		return rows.map((row) => row.id);
	},

	/** Replaces the users of a company; a user's default moves to this company when the entry says so */
	setUsers(companyId: string, users: { user_id: string; is_default?: boolean; role_ids?: string[] }[]) {
		return db.transaction(async (tx) => {
			await tx.delete(UserCompaniesTable).where(eq(UserCompaniesTable.company_id, companyId));
			await tx.delete(RoleUserTable).where(eq(RoleUserTable.company_id, companyId));

			for (const { user_id, is_default = false, role_ids = [] } of users) {
				if (is_default) {
					await tx.update(UserCompaniesTable).set({ is_default: false }).where(eq(UserCompaniesTable.user_id, user_id));
				}
				await tx.insert(UserCompaniesTable).values({ user_id, company_id: companyId, is_default });
				if (role_ids.length) await tx.insert(RoleUserTable).values(role_ids.map((role_id) => ({ user_id, role_id, company_id: companyId })));
			}
		});
	},
};
