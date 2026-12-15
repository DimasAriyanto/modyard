import dayjs from 'dayjs';
import { auditRepository } from '@/server/repositories/audit.repository';
import { currentCompanyIds } from '@/server/request-company';
import type { TAuditLogQuery } from '@/contracts/audit';

/** How far back the log goes when nothing narrows it, so a long log stays quick to open */
const DEFAULT_DAYS = 30;

export class AuditService {
	/**
	 * The log of the companies the request works in, newest first. The history of one record (`entity_id`)
	 * has no date limit; anything wider shows the last 30 days unless `from` says otherwise.
	 */
	async getLogs(query: TAuditLogQuery & { page: number; limit: number }) {
		const companyIds = await currentCompanyIds();
		const from = query.from ?? (query.entity_id ? undefined : dayjs().subtract(DEFAULT_DAYS, 'day').format('YYYY-MM-DD'));
		const filter = { search: query.search, entity: query.entity, entityId: query.entity_id, action: query.action, actorId: query.actor_id, from, to: query.to, companyIds };
		const { page, limit } = query;

		const [data, total] = await Promise.all([auditRepository.findAll({ ...filter, page, limit }), auditRepository.count(filter)]);

		return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getEntities() {
		return auditRepository.findEntities(await currentCompanyIds());
	}
}

export const auditService = new AuditService();
