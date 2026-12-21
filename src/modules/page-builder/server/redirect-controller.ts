import { z } from 'zod';
import { Context } from 'hono';
import { NotFoundError } from '@/server/errors';
import { response } from '@/server/http/response';
import { redirectListQuerySchema, redirectLookupQuerySchema, redirectSchema } from '../redirect-contracts';
import { redirectService } from './redirect-service';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;

function paramId(c: Context) {
	const id = c.req.param('id') as string;
	if (!z.string().uuid().safeParse(id).success) throw new NotFoundError('Redirect');

	return id;
}

// Parsing drops unknown keys, so a client cannot set other columns
const redirectBody = async (c: Context) => redirectSchema.parse(await c.req.json());

export const redirectsController = {
	async index(c: Context) {
		return response.ok(c, await redirectService.getAll(redirectListQuerySchema.parse(c.req.query()).search));
	},

	async show(c: Context) {
		return response.ok(c, await redirectService.getById(paramId(c)));
	},

	async create(c: Context) {
		return response.created(c, await redirectService.create(await redirectBody(c), userId(c)), 'Redirect created');
	},

	async update(c: Context) {
		return response.ok(c, await redirectService.update(paramId(c), await redirectBody(c), userId(c)), 'Redirect updated');
	},

	async delete(c: Context) {
		await redirectService.delete(paramId(c));

		return response.success(c, 'Redirect deleted');
	},

	/** GET /redirects/public?locale=&path= — where a missing address leads, if anywhere */
	async lookup(c: Context) {
		const { locale, path } = redirectLookupQuerySchema.parse(c.req.query());

		return response.ok(c, await redirectService.resolve(locale, path));
	},
};
