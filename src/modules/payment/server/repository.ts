import { and, asc, count, desc, eq, getTableColumns, gte, ilike, inArray, isNull, lt, or, sql, sum } from 'drizzle-orm';
import { recordAudit } from '@/server/audit';
import type { TTransaction } from '@/server/events';
import { db } from '@/server/databases/client';
import { companyScope, nextDocumentNumber } from '../../company/server/public';
import { InvoicesTable } from '../../invoice/server/public';
import type { TPaymentMethod } from '../contracts';
import { PaymentsTable, type TInsertPayment, type TSelectPayment } from './schema';

type TFilter = { search?: string; method?: TPaymentMethod };

const LOOKUP_LIMIT = 500;

// A payment belongs to the company of its invoice
const scope = () => companyScope(InvoicesTable.company_id);

async function buildFilter({ search, method }: TFilter) {
	const keyword = search ? `%${search}%` : undefined;

	return and(
		await scope(),
		method ? eq(PaymentsTable.method, method) : undefined,
		keyword
			? or(
					ilike(PaymentsTable.number, keyword),
					ilike(PaymentsTable.reference, keyword),
					ilike(InvoicesTable.number, keyword),
					ilike(InvoicesTable.customer_name, keyword),
				)
			: undefined,
	);
}

/** Voided payments do not count towards anything */
const isActive = isNull(PaymentsTable.voided_at);

const withInvoice = {
	...getTableColumns(PaymentsTable),
	invoice_number: InvoicesTable.number,
	customer_name: InvoicesTable.customer_name,
	currency: InvoicesTable.currency,
	invoice_total: InvoicesTable.total,
};

export class PaymentRepository {
	async findAll({ page, limit, ...filter }: TFilter & { page: number; limit: number }) {
		return db
			.select(withInvoice)
			.from(PaymentsTable)
			.innerJoin(InvoicesTable, eq(PaymentsTable.invoice_id, InvoicesTable.id))
			.where(await buildFilter(filter))
			.orderBy(desc(PaymentsTable.created_at))
			.limit(limit)
			.offset((page - 1) * limit);
	}

	async count(filter: TFilter): Promise<number> {
		const [result] = await db
			.select({ total: count() })
			.from(PaymentsTable)
			.innerJoin(InvoicesTable, eq(PaymentsTable.invoice_id, InvoicesTable.id))
			.where(await buildFilter(filter));

		return result.total;
	}

	async findById(id: string) {
		const [payment] = await db
			.select(withInvoice)
			.from(PaymentsTable)
			.innerJoin(InvoicesTable, eq(PaymentsTable.invoice_id, InvoicesTable.id))
			.where(and(eq(PaymentsTable.id, id), await scope()));

		return payment;
	}

	/** Amount received per invoice; invoices without active payments are left out */
	async paidAmounts(invoiceIds: string[], executor: typeof db | TTransaction = db) {
		if (!invoiceIds.length) return new Map<string, number>();

		const rows = await executor
			.select({ invoice_id: PaymentsTable.invoice_id, paid: sum(PaymentsTable.amount) })
			.from(PaymentsTable)
			.where(and(inArray(PaymentsTable.invoice_id, invoiceIds), isActive))
			.groupBy(PaymentsTable.invoice_id);

		return new Map(rows.map((row) => [row.invoice_id, Number(row.paid)]));
	}

	/** Total received and the latest payment date of one invoice */
	async summary(tx: TTransaction, invoiceId: string) {
		const [row] = await tx
			.select({ paid: sum(PaymentsTable.amount), last_paid_on: sql<string | null>`max(${PaymentsTable.paid_on})::text` })
			.from(PaymentsTable)
			.where(and(eq(PaymentsTable.invoice_id, invoiceId), isActive));

		return { paid: Number(row.paid ?? 0), last_paid_on: row.last_paid_on };
	}

	/** Inserts a payment under the next receipt number of its company */
	async insert(tx: TTransaction, data: Omit<TInsertPayment, 'number'>): Promise<TSelectPayment> {
		const number = await nextDocumentNumber(tx, { companyId: data.company_id, type: 'payment', date: data.paid_on, fallback: 'RCP-{YYYY}-{0000}' });
		const [payment] = await tx.insert(PaymentsTable).values({ ...data, number }).returning();
		await recordAudit(tx, { entity: 'payment', entityId: payment.id, action: 'create', companyId: payment.company_id, after: payment, fields: ['number', 'invoice_id', 'paid_on', 'amount', 'method', 'reference'] });

		return payment;
	}

	/** Returns `undefined` if the payment was already voided */
	async markVoid(tx: TTransaction, id: string, data: { void_reason: string; voided_by?: string }) {
		const [payment] = await tx
			.update(PaymentsTable)
			.set({ ...data, voided_at: new Date().toISOString() })
			.where(and(eq(PaymentsTable.id, id), isActive))
			.returning();
		if (payment) await recordAudit(tx, { entity: 'payment', entityId: id, action: 'void', companyId: payment.company_id, after: payment, fields: ['number', 'amount', 'void_reason'] });

		return payment;
	}

	/** Count and sum of the payments dated from `from` up to, but not including, `before` */
	async received({ from, before, currency }: { from: string; before: string; currency: string }) {
		const [row] = await db
			.select({ count: count(), amount: sum(PaymentsTable.amount) })
			.from(PaymentsTable)
			.innerJoin(InvoicesTable, eq(PaymentsTable.invoice_id, InvoicesTable.id))
			.where(and(isActive, eq(InvoicesTable.currency, currency), gte(PaymentsTable.paid_on, from), lt(PaymentsTable.paid_on, before), await scope()));

		return { count: row.count, amount: Number(row.amount ?? 0) };
	}

	/** Issued invoices still waiting for money, oldest first */
	async findPayableInvoices() {
		const invoices = await db
			.select({
				id: InvoicesTable.id,
				number: InvoicesTable.number,
				customer_name: InvoicesTable.customer_name,
				currency: InvoicesTable.currency,
				total: InvoicesTable.total,
			})
			.from(InvoicesTable)
			.where(and(eq(InvoicesTable.status, 'issued'), sql`${InvoicesTable.total} > 0`, await scope()))
			.orderBy(asc(InvoicesTable.issue_date), asc(InvoicesTable.number))
			.limit(LOOKUP_LIMIT);

		const paid = await this.paidAmounts(invoices.map((invoice) => invoice.id));

		return invoices.map((invoice) => ({ ...invoice, paid: paid.get(invoice.id) ?? 0 }));
	}
}

export const paymentRepository = new PaymentRepository();
