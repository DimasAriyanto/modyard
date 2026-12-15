import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { settingService } from '@/server/services';
import dayjs, { todayIn } from '@/libs/dayjs';
import { blankToNull } from '@/libs/string';
import { companyForNewRecord, isUsableBy } from '../../company/server/public';
import { findCustomer } from '../../contact/server/public';
import { findProduct } from '../../product/server/public';
import { findTax, getTaxOptions } from '../../tax/server/public';
import { computeTotals, MAX_AMOUNT } from '../calc';
import type { TInvoiceAction, TInvoiceRequest, TInvoiceStatus } from '../contracts';
import { invoiceRepository } from './repository';
import type { TSelectInvoice } from './schema';
import { getInvoiceSettlement } from './settlement';

const OVERDUE_LIST_SIZE = 5;
// Keeps one query below Postgres' limit on bound parameters
const PAID_LOOKUP_BATCH = 5000;

const NOT_DRAFT = 'Only draft invoices can be changed';

const ACTIONS: Record<Exclude<TInvoiceAction, 'issue'>, { from: TInvoiceStatus[]; to: TInvoiceStatus; error: string }> = {
	pay: { from: ['issued'], to: 'paid', error: 'Only issued invoices can be marked as paid' },
	unpay: { from: ['paid'], to: 'issued', error: 'Only paid invoices can be marked as unpaid' },
	void: { from: ['issued'], to: 'void', error: 'Only issued, unpaid invoices can be voided' },
};

export class InvoiceService {
	async getAllInvoices(options: { page: number; limit: number; search?: string; status?: TInvoiceStatus }) {
		const { page, limit } = options;
		const [invoices, total] = await Promise.all([invoiceRepository.findAll(options), invoiceRepository.count(options)]);

		return { data: await this.withPayments(invoices), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getInvoiceById(id: string) {
		const invoice = await invoiceRepository.findById(id);

		if (!invoice) {
			throw new NotFoundError('Invoice');
		}

		const [result] = await this.withPayments([invoice]);

		return result;
	}

	async getSummary() {
		const [settings, issued] = await Promise.all([settingService.getSettings(), invoiceRepository.findIssued()]);
		const today = todayIn(settings.timezone);
		const local = issued.filter((invoice) => invoice.currency === settings.currency);
		const paid = await this.paidInBatches(local.map((invoice) => invoice.id));

		// Summed as integer cents so no floating point error creeps in
		const owing = local
			.map((invoice) => ({ ...invoice, cents: Math.round(invoice.total * 100) - Math.round((paid.get(invoice.id) ?? 0) * 100) }))
			.filter((invoice) => invoice.cents > 0);
		const overdue = owing.flatMap((invoice) =>
			invoice.due_date && invoice.due_date < today ? [{ ...invoice, due_date: invoice.due_date }] : [],
		);
		const totalOf = (list: { cents: number }[]) => ({
			count: list.length,
			amount: list.reduce((sum, invoice) => sum + invoice.cents, 0) / 100,
		});

		return {
			currency: settings.currency,
			outstanding: totalOf(owing),
			overdue: totalOf(overdue),
			overdue_invoices: overdue.slice(0, OVERDUE_LIST_SIZE).map((invoice) => ({
				id: invoice.id,
				number: invoice.number,
				customer_name: invoice.customer_name,
				due_date: invoice.due_date,
				days_overdue: dayjs.utc(today).diff(dayjs.utc(invoice.due_date), 'day'),
				balance: invoice.cents / 100,
			})),
			other_currency_count: issued.length - local.length,
		};
	}

	getCustomerOptions() {
		return invoiceRepository.findCustomerOptions();
	}

	getProductOptions() {
		return invoiceRepository.findProductOptions();
	}

	getTaxOptions() {
		return getTaxOptions();
	}

	/** The invoice belongs to `company_id`, or to the company the request works in */
	async createInvoice(data: TInvoiceRequest & { created_by?: string; company_id?: string }) {
		const settings = await settingService.getSettings();
		const companyId = data.company_id ?? (await companyForNewRecord());
		const { header, items } = await this.buildDraft(data, settings.currency, companyId);

		const invoice = await invoiceRepository.create({ ...header, company_id: companyId, created_by: data.created_by }, items);

		return this.getInvoiceById(invoice.id);
	}

	async updateInvoice(id: string, data: TInvoiceRequest & { updated_by?: string }) {
		const existing = await this.getInvoiceById(id);
		if (existing.status !== 'draft') {
			throw new ConflictError(NOT_DRAFT);
		}

		const { header, items } = await this.buildDraft(data, existing.currency, existing.company_id, existing.customer_id, existing.tax_id);

		if (!(await invoiceRepository.updateDraft(id, { ...header, updated_by: data.updated_by }, items))) {
			throw new ConflictError(NOT_DRAFT);
		}

		return this.getInvoiceById(id);
	}

	async deleteInvoice(id: string) {
		await this.getInvoiceById(id);

		if (!(await invoiceRepository.deleteDraft(id))) {
			throw new ConflictError('Only draft invoices can be deleted. Void an issued invoice instead.');
		}
	}

	async applyAction(id: string, action: TInvoiceAction, userId?: string) {
		const existing = await this.getInvoiceById(id);

		if (action === 'issue') {
			// Take the customer details as they are at the moment of issuing
			const customer = await this.requireCustomer(existing.customer_id, existing.company_id);
			const issued = await invoiceRepository.issue(id, { ...this.customerSnapshot(customer), updated_by: userId });
			if (!issued) {
				throw new ConflictError('Only draft invoices can be issued');
			}
		} else {
			const { from, to, error } = ACTIONS[action];
			const changed =
				from.includes(existing.status) &&
				(await invoiceRepository.transition(
					id,
					existing.status,
					{ status: to, paid_at: to === 'paid' ? new Date().toISOString() : null, updated_by: userId },
					async (tx) => getInvoiceSettlement()?.assertManualAction(tx, existing, action),
				));
			if (!changed) {
				throw new ConflictError(error);
			}
		}

		return this.getInvoiceById(id);
	}

	/** Adds what the payment-recording module, if any, knows about each invoice */
	private async withPayments<T extends TSelectInvoice>(invoices: T[]) {
		const settlement = getInvoiceSettlement();
		const paid = await settlement?.paidAmounts(invoices.map((invoice) => invoice.id));

		return invoices.map((invoice) => ({
			...invoice,
			paid_amount: paid ? (paid.get(invoice.id) ?? 0) : null,
			record_payment: invoice.status === 'issued' && invoice.total > 0 ? (settlement?.recordPayment(invoice.id) ?? null) : null,
		}));
	}

	private async paidInBatches(ids: string[]) {
		const settlement = getInvoiceSettlement();
		const paid = new Map<string, number>();

		for (let start = 0; settlement && start < ids.length; start += PAID_LOOKUP_BATCH) {
			const batch = await settlement.paidAmounts(ids.slice(start, start + PAID_LOOKUP_BATCH));
			batch.forEach((amount, id) => paid.set(id, amount));
		}

		return paid;
	}

	/** Validates references and computes every amount; client-sent totals are never trusted */
	private async buildDraft(data: TInvoiceRequest, currency: string, companyId: string, currentCustomerId?: string, currentTaxId?: string | null) {
		const customer = await this.requireCustomer(data.customer_id, companyId);
		if (!customer.is_active && customer.id !== currentCustomerId) {
			throw new ConflictError('Customer is inactive');
		}

		const productIds = [...new Set(data.items.flatMap((item) => (item.product_id ? [item.product_id] : [])))];
		const products = await Promise.all(productIds.map((id) => findProduct(id)));
		// A product of another company is as good as missing
		if (products.some((product) => !product || !isUsableBy(companyId, product.company_id))) {
			throw new NotFoundError('Product');
		}

		const { taxId, taxRate } = await this.resolveTax(data, companyId, currentTaxId);

		// Round to the column scales first, so stored lines and computed totals agree
		const inputs = data.items.map((item) => ({
			...item,
			quantity: Math.round(item.quantity * 1000) / 1000,
			unit_price: Math.round(item.unit_price * 100) / 100,
		}));
		const totals = computeTotals({ items: inputs, discount: data.discount, tax_rate: taxRate, currency });

		if (totals.discountExceedsSubtotal) {
			throw new ValidationError('Discount cannot exceed the subtotal', { discount: ['Discount cannot exceed the subtotal'] });
		}
		if (Math.max(totals.subtotal, totals.total) > MAX_AMOUNT) {
			throw new ValidationError('Invoice total is too large', { items: ['Invoice total is too large'] });
		}

		return {
			header: {
				...this.customerSnapshot(customer),
				customer_id: customer.id,
				issue_date: data.issue_date,
				due_date: data.due_date || null,
				currency,
				subtotal: totals.subtotal,
				discount: totals.discount,
				tax_rate: taxRate,
				tax_id: taxId,
				tax_amount: totals.tax_amount,
				total: totals.total,
				notes: blankToNull(data.notes),
			},
			items: inputs.map((item, index) => ({
				product_id: item.product_id ?? null,
				name: item.name.trim(),
				description: blankToNull(item.description),
				unit: blankToNull(item.unit),
				quantity: item.quantity,
				unit_price: item.unit_price,
				total: totals.lines[index],
				position: index,
			})),
		};
	}

	/**
	 * The rate to charge: the chosen tax's, which must be active and the company's own or shared, or else the
	 * rate sent with the request (no tax means 0). The tax stays selectable on a draft that already uses it.
	 */
	private async resolveTax(data: TInvoiceRequest, companyId: string, currentTaxId?: string | null) {
		if (!data.tax_id) return { taxId: null, taxRate: data.tax_rate ?? 0 };

		const tax = await findTax(data.tax_id);
		if (!tax || !isUsableBy(companyId, tax.company_id)) throw new NotFoundError('Tax');
		if (!tax.is_active && tax.id !== currentTaxId) throw new ConflictError('Tax is inactive');

		return { taxId: tax.id, taxRate: tax.rate };
	}

	private async requireCustomer(id: string, companyId: string) {
		const customer = await findCustomer(id);

		if (!customer || !isUsableBy(companyId, customer.company_id)) {
			throw new NotFoundError('Customer');
		}

		return customer;
	}

	private customerSnapshot(customer: { name: string; email: string | null; phone: string | null; address: string | null }) {
		return {
			customer_name: customer.name,
			customer_email: customer.email,
			customer_phone: customer.phone,
			customer_address: customer.address,
		};
	}
}

export const invoiceService = new InvoiceService();
