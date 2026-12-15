import { and, eq, isNull, or } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { PermissionsTable, RolePermissionTable, RoleUserTable, type TSelectPermission } from '@/server/databases/schemas/users.schema';

/** Role links that count: those for every company, and those for the company the request works in */
const linkScope = (companyId?: string | null) =>
	companyId ? or(isNull(RoleUserTable.company_id), eq(RoleUserTable.company_id, companyId)) : isNull(RoleUserTable.company_id);

export class PermissionRepository {
	/**
	 * Find all permissions
	 */
	async findAll(): Promise<TSelectPermission[]> {
		return db.select().from(PermissionsTable);
	}

	/**
	 * Check whether a user has a given permission through any of their roles in the company they work in
	 */
	async userHasPermission(userId: string, key: string, companyId?: string | null): Promise<boolean> {
		const [result] = await db
			.select({ id: PermissionsTable.id })
			.from(RoleUserTable)
			.innerJoin(RolePermissionTable, eq(RolePermissionTable.role_id, RoleUserTable.role_id))
			.innerJoin(PermissionsTable, eq(PermissionsTable.id, RolePermissionTable.permission_id))
			.where(and(eq(RoleUserTable.user_id, userId), eq(PermissionsTable.name, key), linkScope(companyId)))
			.limit(1);

		return !!result;
	}

	/**
	 * Get the distinct permission names a user has through any of their roles
	 */
	async findKeysForUser(userId: string, companyId?: string | null): Promise<string[]> {
		const rows = await db
			.selectDistinct({ name: PermissionsTable.name })
			.from(RoleUserTable)
			.innerJoin(RolePermissionTable, eq(RolePermissionTable.role_id, RoleUserTable.role_id))
			.innerJoin(PermissionsTable, eq(PermissionsTable.id, RolePermissionTable.permission_id))
			.where(and(eq(RoleUserTable.user_id, userId), linkScope(companyId)));

		return rows.map((r) => r.name);
	}
}

export const permissionRepository = new PermissionRepository();
