import type { Context } from 'hono';
import { setCookie } from 'hono/cookie';
import { getPaginationParams, response } from '@/server/http/response';
import { createCompanySchema, setActiveCompaniesSchema, setCompanyUsersSchema, updateCompanySchema } from '../contracts';
import { ACTIVE_COMPANY_COOKIE, requestedCompanies } from './active';
import { companyService } from './service';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const id = (c: Context) => c.req.param('id') as string;
const isAdmin = (c: Context) => c.get('role') === 'admin';

export const companiesController = {
	async index(c: Context) {
		const { data, meta } = await companyService.getAll(getPaginationParams(c));

		return response.paginated(c, data, meta, 'OK');
	},

	/** The companies the signed-in user may work in, with the ones selected marked */
	async mine(c: Context) {
		return response.ok(c, await companyService.getMine(userId(c), { isAdmin: isAdmin(c), requested: requestedCompanies(c) }));
	},

	/** Chooses the companies to work in; the first is the main one. Web keeps it in a cookie, apps send `x-company`. */
	async setActive(c: Context) {
		const { company_ids } = setActiveCompaniesSchema.parse(await c.req.json());
		const ids = await companyService.assertAllowed(userId(c), company_ids, { isAdmin: isAdmin(c) });

		setCookie(c, ACTIVE_COMPANY_COOKIE, ids.join(','), { path: '/', sameSite: 'Lax', maxAge: 60 * 60 * 24 * 365 });

		return response.ok(c, await companyService.getMine(userId(c), { isAdmin: isAdmin(c), requested: ids.join(',') }), 'Company selected');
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
