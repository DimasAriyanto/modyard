import type { TTransaction } from '@/server/events';
import { db } from '@/server/databases/client';
import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { settingService } from '@/server/services';
import dayjs, { todayIn } from '@/libs/dayjs';
import { blankToNull } from '@/libs/string';
import { currencyDecimals } from '../../invoice/contracts';
import { inScope } from '../../company/server/public';
import { lockInvoice, setInvoiceStatus } from '../../invoice/server/public';
import type { TPaymentMethod, TPaymentRequest } from '../contracts';
import { paymentRepository } from './repository';

// Money is compared as integer cents so sums such as 0.1 + 0.2 stay exact
const toCents = (amount: number) => Math.round(amount * 100);

const invalidAmount = (message: string) => new ValidationError(message, { amount: [message] });

export class PaymentService {
	async getAllPayments(options: { page: number; limit: number; search?: string; method?: TPaymentMethod }) {
		const { page, limit } = options;
		const [payments, total] = await Promise.all([paymentRepository.findAll(options), paymentRepository.count(options)]);

		return { data: payments, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getPaymentById(id: string) {
		const payment = await paymentRepository.findById(id);

		if (!payment) {
			throw new NotFoundError('Payment');
		}

		const paid = await paymentRepository.paidAmounts([payment.invoice_id]);

		return { ...payment, invoice_paid: paid.get(payment.invoice_id) ?? 0 };
	}

	async getSummary() {
		const settings = await settingService.getSettings();
		const month = todayIn(settings.timezone).slice(0, 7);
		const from = `${month}-01`;
		const before = dayjs.utc(from).add(1, 'month').format('YYYY-MM-DD');

		return { currency: settings.currency, month, received: await paymentRepository.received({ from, before, currency: settings.currency }) };
	}

	getPayableInvoices() {
		return paymentRepository.findPayableInvoices();
	}

	/** Records money received; the invoice becomes paid once nothing is left to pay */
	async recordPayment(data: TPaymentRequest & { created_by?: string }) {
		// One day of slack covers every timezone ahead of UTC
		if (data.paid_on > new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)) {
			const message = 'Payment date cannot be in the future';
			throw new ValidationError(message, { paid_on: [message] });
		}

		const payment = await db.transaction(async (tx) => {
			// The lock serialises payments of one invoice, so together they cannot exceed its total
			const invoice = await this.lockInvoice(tx, data.invoice_id);
			if (invoice.status !== 'issued') {
				throw new ConflictError('Payments can only be recorded on issued invoices');
			}

			const cents = toCents(data.amount);
			const decimals = currencyDecimals(invoice.currency);
			if (Math.abs(data.amount * 100 - cents) > 1e-6 || (decimals === 0 && cents % 100 !== 0)) {
				throw invalidAmount(decimals === 0 ? `${invoice.currency} amounts cannot have decimals` : 'Amount has too many decimals');
			}

			const { paid } = await paymentRepository.summary(tx, invoice.id);
			if (cents > toCents(invoice.total) - toCents(paid)) {
				throw invalidAmount('Amount is more than the balance due');
			}

			const created = await paymentRepository.insert(tx, {
				company_id: invoice.company_id,
				invoice_id: invoice.id,
				paid_on: data.paid_on,
				amount: cents / 100,
				method: data.method,
				reference: blankToNull(data.reference),
				note: blankToNull(data.note),
				created_by: data.created_by,
			});
			await this.syncInvoice(tx, invoice, data.created_by);

			return created;
		});

		return this.getPaymentById(payment.id);
	}

	/** Cancels a payment; a paid invoice that is no longer covered returns to issued */
	async voidPayment(id: string, reason: string, userId?: string) {
		const existing = await this.getPaymentById(id);

		await db.transaction(async (tx) => {
			const invoice = await this.lockInvoice(tx, existing.invoice_id);

			if (!(await paymentRepository.markVoid(tx, id, { void_reason: reason.trim(), voided_by: userId }))) {
				throw new ConflictError('Payment is already voided');
			}
			await this.syncInvoice(tx, invoice, userId);
		});

		return this.getPaymentById(id);
	}

	private async lockInvoice(tx: TTransaction, id: string) {
		const invoice = await lockInvoice(tx, id);

		// An invoice of another company does not exist as far as this request is concerned
		if (!invoice || !(await inScope(invoice.company_id))) {
			throw new NotFoundError('Invoice');
		}

		return invoice;
	}

	/** Derives the invoice status from its active payments */
	private async syncInvoice(tx: TTransaction, invoice: { id: string; status: string; total: number }, userId?: string) {
		const { paid, last_paid_on } = await paymentRepository.summary(tx, invoice.id);
		const covered = toCents(paid) >= toCents(invoice.total);

		if (covered && invoice.status === 'issued') {
			// Midday keeps the date unchanged when displayed in the app's timezone
			await setInvoiceStatus(tx, invoice.id, { status: 'paid', paid_at: `${last_paid_on}T12:00:00`, updated_by: userId });
		} else if (!covered && invoice.status === 'paid') {
			await setInvoiceStatus(tx, invoice.id, { status: 'issued', paid_at: null, updated_by: userId });
		}
	}
}

export const paymentService = new PaymentService();
