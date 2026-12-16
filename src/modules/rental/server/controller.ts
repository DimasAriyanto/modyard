import { z } from 'zod';
import { Context } from 'hono';
import { ValidationError } from '@/server/errors';
import { response, getPaginationParams } from '@/server/http/response';
import { daysBetween } from '../availability';
import { MAX_DAYS, RENTAL_STATUSES, rentalRequestSchema, unitRequestSchema } from '../contracts';
import { rentalService } from './service';

const CALENDAR_DAYS = 14;

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const param = (c: Context) => c.req.param('id') as string;

/** Query filters that are not valid are ignored rather than sent to the database */
const dateQuery = (c: Context, name: string) => z.iso.date().safeParse(c.req.query(name)).data;
const uuidQuery = (c: Context, name: string) => z.string().uuid().safeParse(c.req.query(name)).data;

// Parsing again strips unknown keys, so a client cannot set columns such as `status`
const rentalBody = async (c: Context) => rentalRequestSchema.parse(await c.req.json());
const unitBody = async (c: Context) => unitRequestSchema.parse(await c.req.json());

export const rentalsController = {
	/** GET /rentals */
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);
		const status = RENTAL_STATUSES.find((value) => value === c.req.query('status'));

		const result = await rentalService.getAllRentals({ page, limit, search, status, unitId: uuidQuery(c, 'unit_id') });

		return response.paginated(c, result.data, {
			page: result.meta.page,
			limit: result.meta.limit,
			total: result.meta.total,
			totalPages: result.meta.pages,
		}, 'OK');
	},

	/** GET /rentals/availability?from= — free stock per unit, day by day */
	async availability(c: Context) {
		return response.ok(c, await rentalService.getAvailability(dateQuery(c, 'from'), CALENDAR_DAYS));
	},

	/** GET /rentals/free-stock?unit_id=&start=&end=&exclude= */
	async freeStock(c: Context) {
		const unitId = uuidQuery(c, 'unit_id');
		const start = dateQuery(c, 'start');
		const end = dateQuery(c, 'end');

		if (!unitId || !start || !end || end <= start || daysBetween(start, end) > MAX_DAYS) {
			throw new ValidationError('An item and a valid date range are required');
		}

		return response.ok(c, await rentalService.getFreeStock(unitId, start, end, uuidQuery(c, 'exclude')));
	},

	/** GET /rentals/summary — figures for the dashboard */
	async summary(c: Context) {
		return response.ok(c, await rentalService.getSummary());
	},

	/** GET /rentals/lookup/customers */
	async customerOptions(c: Context) {
		return response.ok(c, await rentalService.getCustomerOptions());
	},

	/** GET /rentals/lookup/products */
	async productOptions(c: Context) {
		return response.ok(c, await rentalService.getProductOptions());
	},

	/** GET /rentals/:id */
	async show(c: Context) {
		return response.ok(c, await rentalService.getRentalById(param(c)));
	},

	/** POST /rentals */
	async create(c: Context) {
		const rental = await rentalService.createRental({ ...(await rentalBody(c)), created_by: userId(c) });

		return response.created(c, rental, 'Rental booked successfully');
	},

	/** PUT /rentals/:id */
	async update(c: Context) {
		const rental = await rentalService.updateRental(param(c), { ...(await rentalBody(c)), updated_by: userId(c) });

		return response.ok(c, rental, 'Rental updated successfully');
	},

	/** POST /rentals/:id/actions */
	async action(c: Context) {
		const { action } = await c.req.json();
		const rental = await rentalService.applyAction(param(c), action, userId(c));

		return response.ok(c, rental, 'Rental updated successfully');
	},

	/** POST /rentals/:id/invoice */
	async invoice(c: Context) {
		return response.created(c, await rentalService.createInvoice(param(c), userId(c)), 'Draft invoice created');
	},

	/** GET /rentals/units */
	async units(c: Context) {
		return response.ok(c, await rentalService.getUnits());
	},

	/** POST /rentals/units */
	async createUnit(c: Context) {
		return response.created(c, await rentalService.createUnit({ ...(await unitBody(c)), created_by: userId(c) }), 'Item created successfully');
	},

	/** PUT /rentals/units/:id */
	async updateUnit(c: Context) {
		return response.ok(c, await rentalService.updateUnit(param(c), { ...(await unitBody(c)), updated_by: userId(c) }), 'Item updated successfully');
	},

	/** DELETE /rentals/units/:id — only while unused */
	async deleteUnit(c: Context) {
		await rentalService.deleteUnit(param(c));

		return response.success(c, 'Item deleted successfully');
	},
};
