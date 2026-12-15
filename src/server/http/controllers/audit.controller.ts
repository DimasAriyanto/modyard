import { Context } from 'hono';
import { auditService } from '@/server/services/audit.service';
import { ValidationError } from '@/server/errors';
import { response } from '@/server/http/response';
import { auditLogQuerySchema } from '@/contracts/audit';

export const auditController = {
	/**
	 * GET /audit-logs
	 * The log of the companies the request works in, newest first
	 */
	async index(c: Context) {
		const parsed = auditLogQuerySchema.safeParse(c.req.query());
		if (!parsed.success) throw new ValidationError(parsed.error.issues[0].message);

		const result = await auditService.getLogs(parsed.data);

		return response.paginated(c, result.data, {
			page: result.meta.page,
			limit: result.meta.limit,
			total: result.meta.total,
			totalPages: result.meta.pages,
		}, 'OK');
	},

	/**
	 * GET /audit-logs/entities
	 * The kinds of record that have a log, for the filter
	 */
	async entities(c: Context) {
		return response.ok(c, await auditService.getEntities());
	},
};
