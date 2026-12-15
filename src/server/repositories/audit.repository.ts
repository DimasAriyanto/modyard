import { and, count, desc, eq, gte, ilike, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable, UsersTable } from '@/server/databases/schemas';

export type TAuditFilter = {
	search?: string;
	entity?: string;
	entityId?: string;
	action?: string;
	actorId?: string;
	/** From this day on */
	from?: string;
	/** Up to the end of this day */
	to?: string;
	/** The companies the request works in, plus what belongs to none (shared records); `null` is not limited */
	companyIds: string[] | null;
};

/** Logs of the given companies, and of records that belong to no company, which every company shares */
const ownedBy = (companyIds: string[]) => or(isNull(AuditLogsTable.company_id), inArray(AuditLogsTable.company_id, companyIds));

function buildFilter(filter: TAuditFilter) {
	const keyword = filter.search ? `%${filter.search}%` : undefined;

	return and(
		keyword
			? or(ilike(AuditLogsTable.entity, keyword), ilike(AuditLogsTable.action, keyword), ilike(UsersTable.name, keyword), ilike(UsersTable.email, keyword))
			: undefined,
		filter.companyIds ? ownedBy(filter.companyIds) : undefined,
		filter.entity ? eq(AuditLogsTable.entity, filter.entity) : undefined,
		filter.entityId ? eq(AuditLogsTable.entity_id, filter.entityId) : undefined,
		filter.action ? eq(AuditLogsTable.action, filter.action) : undefined,
		filter.actorId ? eq(AuditLogsTable.actor_id, filter.actorId) : undefined,
		filter.from ? gte(AuditLogsTable.created_at, filter.from) : undefined,
		filter.to ? lt(AuditLogsTable.created_at, sql`(${filter.to}::date + 1)::timestamp`) : undefined,
	);
}

export class AuditRepository {
	/** Newest first; the id grows with time, so it breaks ties between rows of the same moment */
	async findAll({ page, limit, ...filter }: TAuditFilter & { page: number; limit: number }) {
		return db
			.select({
				id: AuditLogsTable.id,
				company_id: AuditLogsTable.company_id,
				entity: AuditLogsTable.entity,
				entity_id: AuditLogsTable.entity_id,
				action: AuditLogsTable.action,
				changes: AuditLogsTable.changes,
				actor_id: AuditLogsTable.actor_id,
				actor_name: UsersTable.name,
				actor_email: UsersTable.email,
				created_at: AuditLogsTable.created_at,
			})
			.from(AuditLogsTable)
			.leftJoin(UsersTable, eq(UsersTable.id, AuditLogsTable.actor_id))
			.where(buildFilter(filter))
			.orderBy(desc(AuditLogsTable.created_at), desc(AuditLogsTable.id))
			.limit(limit)
			.offset((page - 1) * limit);
	}

	async count(filter: TAuditFilter): Promise<number> {
		const [result] = await db
			.select({ total: count() })
			.from(AuditLogsTable)
			.leftJoin(UsersTable, eq(UsersTable.id, AuditLogsTable.actor_id))
			.where(buildFilter(filter));

		return result.total;
	}

	/** The kinds of record that have a log in the companies the request works in */
	async findEntities(companyIds: string[] | null): Promise<string[]> {
		const rows = await db
			.selectDistinct({ entity: AuditLogsTable.entity })
			.from(AuditLogsTable)
			.where(companyIds ? ownedBy(companyIds) : undefined);

		return rows.map((row) => row.entity).sort();
	}
}

export const auditRepository = new AuditRepository();
