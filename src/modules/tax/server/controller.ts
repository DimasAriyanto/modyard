import type { Context } from 'hono';
import { getPaginationParams, response } from '@/server/http/response';
import { createTaxSchema, updateTaxSchema } from '../contracts';
import { taxService } from './service';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const id = (c: Context) => c.req.param('id') as string;

export const taxesController = {
	async index(c: Context) {
		const { data, meta } = await taxService.getAll(getPaginationParams(c));

		return response.paginated(c, data, meta, 'OK');
	},

	async show(c: Context) {
		return response.ok(c, await taxService.getById(id(c)));
	},

	async create(c: Context) {
		// Parsing again drops keys the schema does not know
		const body = createTaxSchema.parse(await c.req.json());

		return response.created(c, await taxService.create({ ...body, created_by: userId(c) }), 'Tax created');
	},

	async update(c: Context) {
		const body = updateTaxSchema.parse(await c.req.json());

		return response.ok(c, await taxService.update(id(c), { ...body, updated_by: userId(c) }), 'Tax updated');
	},

	async delete(c: Context) {
		await taxService.remove(id(c));

		return response.success(c, 'Tax deleted');
	},
};
