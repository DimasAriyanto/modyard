import type { Context } from 'hono';
import { getPaginationParams, response } from '@/server/http/response';
import { createCompanySchema, setCompanyUsersSchema, updateCompanySchema } from '../contracts';
import { companyService } from './service';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const id = (c: Context) => c.req.param('id') as string;

export const companiesController = {
	async index(c: Context) {
		const { data, meta } = await companyService.getAll(getPaginationParams(c));

		return response.paginated(c, data, meta, 'OK');
	},

	/** The companies the signed-in user may work in */
	async mine(c: Context) {
		return response.ok(c, await companyService.getAccessOf(userId(c)));
	},

	async show(c: Context) {
		return response.ok(c, await companyService.getById(id(c)));
	},

	async create(c: Context) {
		// Parsing again drops keys the schema does not know
		const body = createCompanySchema.parse(await c.req.json());

		return response.created(c, await companyService.create({ ...body, created_by: userId(c) }), 'Company created');
	},

	async update(c: Context) {
		const body = updateCompanySchema.parse(await c.req.json());

		return response.ok(c, await companyService.update(id(c), { ...body, updated_by: userId(c) }), 'Company updated');
	},

	async users(c: Context) {
		return response.ok(c, await companyService.getUsers(id(c)));
	},

	async setUsers(c: Context) {
		const body = setCompanyUsersSchema.parse(await c.req.json());

		return response.ok(c, await companyService.setUsers(id(c), body), 'Users updated');
	},

	async delete(c: Context) {
		await companyService.remove(id(c));

		return response.success(c, 'Company deleted');
	},
};
