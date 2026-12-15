import { Context } from 'hono';
import { contactService } from './service';
import { response, getPaginationParams } from '@/server/http/response';
import { contactRoleSchema } from '../contracts';

export const contactsController = {
	/**
	 * GET /contacts
	 * Get contacts with pagination, search and an optional role
	 */
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);

		// ?role=customer or ?role=supplier; anything else lists everyone
		const role = contactRoleSchema.safeParse(c.req.query('role')).data;

		const result = await contactService.getAllContacts({ page, limit, search, role });

		return response.paginated(c, result.data, {
			page: result.meta.page,
			limit: result.meta.limit,
			total: result.meta.total,
			totalPages: result.meta.pages,
		}, 'OK');
	},

	/**
	 * GET /contacts/:id
	 */
	async show(c: Context) {
		const id = c.req.param('id') as string;

		return response.ok(c, await contactService.getContactById(id));
	},

	/**
	 * POST /contacts
	 */
	async create(c: Context) {
		const body = await c.req.json();
		const payload = c.get('user') as { auid: string };

		const contact = await contactService.createContact({ ...body, created_by: payload.auid });

		return response.created(c, contact, 'Contact created successfully');
	},

	/**
	 * PUT /contacts/:id
	 */
	async update(c: Context) {
		const id = c.req.param('id') as string;
		const body = await c.req.json();
		const payload = c.get('user') as { auid: string };

		const contact = await contactService.updateContact(id, { ...body, updated_by: payload.auid });

		return response.ok(c, contact, 'Contact updated successfully');
	},

	/**
	 * DELETE /contacts/:id
	 */
	async delete(c: Context) {
		const id = c.req.param('id') as string;
		await contactService.deleteContact(id);

		return response.success(c, 'Contact deleted successfully');
	},
};
