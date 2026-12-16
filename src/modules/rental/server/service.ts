import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { settingService } from '@/server/services';
import { todayIn } from '@/libs/dayjs';
import { blankToNull } from '@/libs/string';
import { companyForNewRecord, findCompany, isUsableBy } from '../../company/server/public';
import { findCustomer } from '../../contact/server/public';
import { computeTotals, MAX_AMOUNT } from '../../invoice/contracts';
import { createInvoice, deleteInvoice, getCustomerOptions } from '../../invoice/server/public';
import { createProduct, findProduct, listProducts } from '../../product/server/public';
import { addDays, bookedOn, daysBetween, peakBooked, type TStay } from '../availability';
import { EDITABLE_STATUSES, RENTAL_TRANSITIONS, type TRentalAction, type TRentalRequest, type TUnitRequest } from '../contracts';
import { rentalRepository, type TRentalFilter } from './repository';

const NOT_EDITABLE = 'Returned and cancelled rentals cannot be changed';
/** Far enough ahead to include every future booking */
const FOREVER = '9999-12-31';

const ACTION_ERRORS: Record<TRentalAction, string> = {
	confirm: 'Only pending rentals can be confirmed',
	pickup: 'Only confirmed rentals can be handed over',
	return: 'Only rentals that are out can be returned',
	cancel: 'Only pending or confirmed rentals can be cancelled',
	reopen: 'Only returned rentals can be reopened',
};

/** Items left for a date range. Days already past cannot be booked, so they are not counted */
function freeStock(quantity: number, holding: TStay[], start: string, end: string, today: string) {
	const from = start < today ? today : start;

	return from < end ? quantity - peakBooked(holding, from, end, today) : quantity;
}

type TRow = NonNullable<Awaited<ReturnType<typeof rentalRepository.findById>>>;

function present({ invoice_number, invoice_status, ...rental }: TRow, today: string) {
	const days = daysBetween(rental.start_date, rental.end_date);
	const lateUntil = rental.status === 'active' ? today : rental.returned_on;

	return {
		...rental,
		days,
		total: computeTotals({
			items: [{ quantity: days * rental.quantity, unit_price: rental.daily_rate }],
			discount: 0,
			tax_rate: 0,
			currency: rental.currency,
		}).total,
		late_days: lateUntil ? Math.max(0, daysBetween(rental.end_date, lateUntil)) : 0,
		invoice: rental.invoice_id && invoice_status ? { id: rental.invoice_id, number: invoice_number, status: invoice_status } : null,
	};
}

const invalid = (field: string, message: string) => new ValidationError(message, { [field]: [message] });

const shortOfStock = (name: string, free: number) =>
	new ConflictError(free > 0 ? `Only ${free} of ${name} available for these dates` : `${name} is fully booked for these dates`);

export class RentalService {
	async getAllRentals(options: TRentalFilter & { page: number; limit: number }) {
		const { page, limit } = options;
		const [rows, total, today] = await Promise.all([rentalRepository.findAll(options), rentalRepository.count(options), this.today()]);

		return { data: rows.map((row) => present(row, today)), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getRentalById(id: string) {
		const [rental, today] = await Promise.all([rentalRepository.findById(id), this.today()]);

		if (!rental) {
			throw new NotFoundError('Rental');
		}

		return present(rental, today);
	}

	/** Free items per unit for each of `length` days */
	async getAvailability(requested: string | undefined, length: number) {
		const today = await this.today();
		const from = requested ?? today;
		const dates = Array.from({ length }, (_, index) => addDays(from, index));
		const [units, holding] = await Promise.all([
			rentalRepository.findUnits(),
			rentalRepository.findHolding({ before: addDays(from, length) }),
		]);

		return {
			from,
			dates,
			units: units
				.filter((unit) => unit.is_active || holding.some((rental) => rental.unit_id === unit.id))
				.map((unit) => {
					const own = holding.filter((rental) => rental.unit_id === unit.id);
					return { id: unit.id, name: unit.name, quantity: unit.quantity, free: dates.map((date) => unit.quantity - bookedOn(own, date, today)) };
				}),
		};
	}

	/** Items of a unit still free for a whole date range, ignoring the rental being edited */
	async getFreeStock(unitId: string, start: string, end: string, excludeId?: string) {
		const [unit, holding, today] = await Promise.all([
			this.requireUnit(unitId),
			rentalRepository.findHolding({ unitId, excludeId, before: end }),
			this.today(),
		]);

		return { free: Math.max(0, freeStock(unit.quantity, holding, start, end, today)) };
	}

	async getSummary() {
		const today = await this.today();
		const rows = await rentalRepository.findByStatus(['confirmed', 'active']);
		const out = rows.filter((row) => row.status === 'active');
		const due = out.filter((row) => row.end_date <= today).map((row) => present(row, today));

		return {
			date: today,
			out: { quantity: out.reduce((sum, row) => sum + row.quantity, 0), rentals: out.length },
			pickups_today: rows.filter((row) => row.status === 'confirmed' && row.start_date <= today && row.end_date > today).length,
			overdue: due.filter((rental) => rental.late_days > 0).length,
			returns_due: due,
		};
	}

	async createRental(data: TRentalRequest & { created_by?: string }) {
		const settings = await settingService.getSettings();
		const today = todayIn(settings.timezone);

		if (data.start_date < today) throw invalid('start_date', 'Rentals cannot start in the past');
		const companyId = await companyForNewRecord();
		await this.requireBookableCustomer(data.customer_id, companyId);

		const rental = await rentalRepository.withUnitLock(data.unit_id, async (tx, unit) => {
			if (!unit || !isUsableBy(companyId, unit.company_id)) throw new NotFoundError('Item');
			if (!unit.is_active) throw new ConflictError('Item is inactive');

			const holding = await rentalRepository.findHolding({ unitId: unit.id, before: data.end_date }, tx);
			const free = freeStock(unit.quantity, holding, data.start_date, data.end_date, today);
			if (data.quantity > free) throw shortOfStock(unit.name, free);

			return rentalRepository.insert(tx, { ...this.values(data), company_id: companyId, currency: settings.currency, created_by: data.created_by });
		});

		return this.getRentalById(rental.id);
	}

	async updateRental(id: string, data: TRentalRequest & { updated_by?: string }) {
		const [existing, today] = await Promise.all([this.getRentalById(id), this.today()]);
		if (!EDITABLE_STATUSES.includes(existing.status)) {
			throw new ConflictError(NOT_EDITABLE);
		}

		const datesMoved = existing.start_date !== data.start_date || existing.end_date !== data.end_date;
		const stockChanged = datesMoved || existing.unit_id !== data.unit_id || existing.quantity !== data.quantity;

		if (existing.status === 'active') {
			if (
				existing.unit_id !== data.unit_id ||
				existing.customer_id !== data.customer_id ||
				existing.quantity !== data.quantity ||
				existing.start_date !== data.start_date
			) {
				throw new ConflictError('While a rental is out, only its return date, rate and notes can change');
			}
			if (datesMoved && data.end_date < today) throw invalid('end_date', 'The new return date cannot be in the past');
		} else {
			if (data.start_date !== existing.start_date && data.start_date < today) {
				throw invalid('start_date', 'Rentals cannot start in the past');
			}
			if (data.customer_id !== existing.customer_id) await this.requireBookableCustomer(data.customer_id, existing.company_id);
		}

		await rentalRepository.withUnitLock(data.unit_id, async (tx, unit) => {
			if (!unit || !isUsableBy(existing.company_id, unit.company_id)) throw new NotFoundError('Item');
			if (!unit.is_active && unit.id !== existing.unit_id) throw new ConflictError('Item is inactive');

			// Only a change to what is held needs room, so old rentals stay editable
			if (stockChanged) {
				const holding = await rentalRepository.findHolding({ unitId: unit.id, excludeId: id, before: data.end_date }, tx);
				const free = freeStock(unit.quantity, holding, data.start_date, data.end_date, today);
				if (data.quantity > free) throw shortOfStock(unit.name, free);
			}

			const updated = await rentalRepository.updateIfStatus(id, existing.status, { ...this.values(data), updated_by: data.updated_by }, tx);
			if (!updated) throw new ConflictError('This rental was changed at the same time. Try again.');
		});

		return this.getRentalById(id);
	}

	async applyAction(id: string, action: TRentalAction, userId?: string) {
		const [existing, today] = await Promise.all([this.getRentalById(id), this.today()]);
		const { from, to } = RENTAL_TRANSITIONS[action];
		const failed = new ConflictError(ACTION_ERRORS[action]);

		if (!from.includes(existing.status)) throw failed;
		if (action === 'pickup' && existing.start_date > today) {
			throw new ConflictError('This rental has not started yet. Change its start date to hand it over early.');
		}
		if (action === 'pickup' && existing.end_date <= today) {
			throw new ConflictError('The return date has passed. Change the dates before handing over.');
		}

		const change = {
			status: to,
			updated_by: userId,
			...(action === 'return' ? { returned_on: today } : {}),
			...(action === 'reopen' ? { returned_on: null } : {}),
		};

		// Handing over (again) needs the items to be physically there
		if (action === 'pickup' || action === 'reopen') {
			await rentalRepository.withUnitLock(existing.unit_id, async (tx, unit) => {
				if (!unit) throw new NotFoundError('Item');
				const holding = await rentalRepository.findHolding({ unitId: unit.id, excludeId: id }, tx);

				const out = holding.reduce((sum, rental) => (rental.status === 'active' ? sum + rental.quantity : sum), 0);
				if (existing.quantity > unit.quantity - out) {
					throw new ConflictError(`Not enough of ${unit.name} in stock: ${out} of ${unit.quantity} are still out`);
				}
				// A reopened rental takes back dates that may have been booked since it was returned
				if (action === 'reopen') {
					const until = existing.end_date > today ? existing.end_date : addDays(today, 1);
					const free = unit.quantity - peakBooked(holding, today, until, today);
					if (existing.quantity > free) throw shortOfStock(unit.name, free);
				}

				if (!(await rentalRepository.updateIfStatus(id, existing.status, change, tx))) throw failed;
			});
		} else if (!(await rentalRepository.updateIfStatus(id, existing.status, change))) {
			throw failed;
		}

		return this.getRentalById(id);
	}

	/** Creates a draft invoice for the agreed days, plus a line for a late return */
	async createInvoice(id: string, userId?: string) {
		const [rental, settings] = await Promise.all([this.getRentalById(id), settingService.getSettings()]);

		if (rental.status === 'cancelled') {
			throw new ConflictError('A cancelled rental cannot be invoiced');
		}
		if (rental.invoice && rental.invoice.status !== 'void') {
			throw new ConflictError('This rental already has an invoice');
		}
		if (rental.currency !== settings.currency) {
			throw new ConflictError(`This rental is priced in ${rental.currency}, but invoices now use ${settings.currency}`);
		}

		// Points the lines at the product, unless it is gone or belongs to another company by now
		const unit = await rentalRepository.findUnitById(rental.unit_id);
		const product = unit?.product_id ? await findProduct(unit.product_id) : undefined;
		const productId = product && isUsableBy(rental.company_id, product.company_id) ? product.id : null;

		const line = (name: string, description: string, days: number) => ({
			product_id: productId,
			name,
			description,
			unit: 'day',
			quantity: days * rental.quantity,
			unit_price: rental.daily_rate,
		});
		const amount = rental.quantity > 1 ? `${rental.quantity} × ` : '';

		const invoice = await createInvoice({
			company_id: rental.company_id,
			customer_id: rental.customer_id,
			issue_date: todayIn(settings.timezone),
			discount: 0,
			tax_rate: 0,
			items: [
				line(rental.unit_name, `${amount}${rental.days} day(s), ${rental.start_date} to ${rental.end_date}`, rental.days),
				...(rental.late_days > 0
					? [line(`Late return: ${rental.unit_name}`, `${amount}${rental.late_days} day(s) after ${rental.end_date}`, rental.late_days)]
					: []),
			],
			created_by: userId,
		});

		if (!(await rentalRepository.linkInvoice(id, rental.invoice?.id ?? null, invoice.id))) {
			// Lost a race with another request: do not leave a stray draft behind
			await deleteInvoice(invoice.id);
			throw new ConflictError('This rental was changed at the same time. Try again.');
		}

		return this.getRentalById(id);
	}

	getCustomerOptions() {
		return getCustomerOptions();
	}

	// Units

	getUnits() {
		return rentalRepository.findUnits();
	}

	async getProductOptions() {
		const products = await listProducts(500);

		return products.map(({ id, name, company_id }) => ({ id, name, company_id })).sort((a, b) => a.name.localeCompare(b.name));
	}

	async createUnit(data: TUnitRequest & { created_by?: string }) {
		await this.requireCompany(data.company_id);
		const product = data.product_id ? await this.requireRentableProduct(data.product_id, data.company_id) : await this.productFor(data);

		return rentalRepository.createUnit({ ...data, product_id: product.id, name: product.name, description: blankToNull(data.description) });
	}

	async updateUnit(id: string, data: TUnitRequest & { updated_by?: string }) {
		const current = await this.requireUnit(id);
		await this.requireCompany(data.company_id);
		// Without a product in the request the item keeps the one it has
		const productId = data.product_id ?? current.product_id;
		const product = productId ? await this.requireRentableProduct(productId, data.company_id, id) : await this.productFor(data, id);
		const today = await this.today();

		return rentalRepository.withUnitLock(id, async (tx, unit) => {
			if (!unit) throw new NotFoundError('Item');

			if (data.quantity < unit.quantity) {
				const holding = await rentalRepository.findHolding({ unitId: id }, tx);
				const needed = peakBooked(holding, today, FOREVER, today);
				if (data.quantity < needed) throw new ConflictError(`Current and future rentals need ${needed} of this item`);
			}

			return rentalRepository.updateUnit(tx, id, { ...data, product_id: product.id, name: product.name, description: blankToNull(data.description) });
		});
	}

	async deleteUnit(id: string) {
		await this.requireUnit(id);

		if ((await rentalRepository.countByUnit(id)) > 0) {
			throw new ConflictError('This item has rentals. Deactivate it instead.');
		}

		await rentalRepository.deleteUnit(id);
	}

	private async today() {
		return todayIn((await settingService.getSettings()).timezone);
	}

	private values(data: TRentalRequest) {
		const daily_rate = Math.round(data.daily_rate * 100) / 100;

		// The invoice must be able to hold the amount
		if (daily_rate * data.quantity * daysBetween(data.start_date, data.end_date) > MAX_AMOUNT) {
			throw invalid('daily_rate', 'Rental total is too large');
		}

		return {
			customer_id: data.customer_id,
			unit_id: data.unit_id,
			quantity: data.quantity,
			start_date: data.start_date,
			end_date: data.end_date,
			daily_rate,
			notes: blankToNull(data.notes),
		};
	}

	private async requireCompany(id: string | null | undefined) {
		if (id && !(await findCompany(id))) throw new NotFoundError('Company');
	}

	private async requireBookableCustomer(id: string, companyId: string) {
		const customer = await findCustomer(id);

		if (!customer || !isUsableBy(companyId, customer.company_id)) throw new NotFoundError('Customer');
		if (!customer.is_active) throw new ConflictError('Customer is inactive');
	}

	private async requireUnit(id: string) {
		const unit = await rentalRepository.findUnitById(id);

		if (!unit) {
			throw new NotFoundError('Item');
		}

		return unit;
	}

	/** A product the item's company may rent out, not taken by another item */
	private async requireRentableProduct(productId: string, companyId: string | null | undefined, ownId?: string) {
		const product = await findProduct(productId);
		// A shared item needs a shared product
		const usable = product && (companyId ? isUsableBy(companyId, product.company_id) : !product.company_id);
		if (!product || !usable) throw new NotFoundError('Product');

		const other = await rentalRepository.findUnitByProduct(productId);
		if (other && other.id !== ownId) throw new ConflictError('This product is already a rental item');

		return product;
	}

	/** For a request that only names the item: the product of that name, or a new one */
	private async productFor(data: TUnitRequest & { created_by?: string }, ownId?: string) {
		const name = data.name!.trim();
		const other = await rentalRepository.findUnitByName(name);
		if (other && other.id !== ownId) throw new ConflictError('A rental item with this name already exists');

		const existing = (await listProducts(500)).find(
			(product) => product.name.toLowerCase() === name.toLowerCase() && product.company_id === (data.company_id ?? null),
		);
		if (existing) return existing;

		return createProduct({
			type: 'product',
			name,
			price: 0,
			is_active: true,
			company_id: data.company_id ?? null,
			created_by: data.created_by,
		} as Parameters<typeof createProduct>[0]);
	}
}

export const rentalService = new RentalService();
