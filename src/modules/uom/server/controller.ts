import type { Context } from 'hono';
import { getPaginationParams, response } from '@/server/http/response';
import { createUomSchema, updateUomSchema } from '../contracts';
import { uomService } from './service';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const id = (c: Context) => c.req.param('id') as string;

export const uomsController = {
	async index(c: Context) {
		const { data, meta } = await uomService.getAll(getPaginationParams(c));

		return response.paginated(c, data, meta, 'OK');
	},

	async show(c: Context) {
		return response.ok(c, await uomService.getById(id(c)));
	},

	async create(c: Context) {
		// Parsing again drops keys the schema does not know
		const body = createUomSchema.parse(await c.req.json());

		return response.created(c, await uomService.create({ ...body, created_by: userId(c) }), 'Uom created');
	},

	async update(c: Context) {
		const body = updateUomSchema.parse(await c.req.json());

		return response.ok(c, await uomService.update(id(c), { ...body, updated_by: userId(c) }), 'Uom updated');
	},

	async delete(c: Context) {
		await uomService.remove(id(c));

		return response.success(c, 'Uom deleted');
	},
};
