import { Context } from 'hono';
import { response, getPaginationParams } from '@/server/http/response';
import { INVOICE_STATUSES } from '../contracts';
import { invoiceService } from './service';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;

export const invoicesController = {
	/**
	 * GET /invoices
	 * Get invoices with pagination, search and status filter
	 */
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);
		const status = INVOICE_STATUSES.find((value) => value === c.req.query('status'));

		const result = await invoiceService.getAllInvoices({ page, limit, search, status });

		return response.paginated(c, result.data, {
			page: result.meta.page,
			limit: result.meta.limit,
			total: result.meta.total,
			totalPages: result.meta.pages,
		}, 'OK');
	},

	/** GET /invoices/summary — figures for the dashboard */
	async summary(c: Context) {
		return response.ok(c, await invoiceService.getSummary());
	},

	/** GET /invoices/lookup/customers */
	async customerOptions(c: Context) {
		return response.ok(c, await invoiceService.getCustomerOptions());
	},

	/** GET /invoices/lookup/taxes */
	async taxOptions(c: Context) {
		return response.ok(c, await invoiceService.getTaxOptions());
	},

	/** GET /invoices/lookup/products */
	async productOptions(c: Context) {
		return response.ok(c, await invoiceService.getProductOptions());
	},

	/** GET /invoices/:id — includes line items */
	async show(c: Context) {
		return response.ok(c, await invoiceService.getInvoiceById(c.req.param('id') as string));
	},

	/** POST /invoices — creates a draft */
	async create(c: Context) {
		const body = await c.req.json();
		const invoice = await invoiceService.createInvoice({ ...body, created_by: userId(c) });

		return response.created(c, invoice, 'Invoice created successfully');
	},

	/** PUT /invoices/:id — drafts only */
	async update(c: Context) {
		const body = await c.req.json();
		const invoice = await invoiceService.updateInvoice(c.req.param('id') as string, { ...body, updated_by: userId(c) });

		return response.ok(c, invoice, 'Invoice updated successfully');
	},

	/** POST /invoices/:id/actions — issue, pay, unpay or void */
	async action(c: Context) {
		const { action } = await c.req.json();
		const invoice = await invoiceService.applyAction(c.req.param('id') as string, action, userId(c));

		return response.ok(c, invoice, 'Invoice updated successfully');
	},

	/** DELETE /invoices/:id — drafts only */
	async delete(c: Context) {
		await invoiceService.deleteInvoice(c.req.param('id') as string);

		return response.success(c, 'Invoice deleted successfully');
	},
};
