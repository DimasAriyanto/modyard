import { and, asc, count, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { companyScope } from '../../company/server/public';
import { ContactsTable } from '../../contact/server/public';
import { ProductsTable } from '../../product/server/public';
import {
	InvoiceItemsTable,
	InvoiceSequencesTable,
	InvoicesTable,
	type TInsertInvoice,
	type TInsertInvoiceItem,
	type TSelectInvoice,
} from './schema';
import type { TInvoiceStatus } from '../contracts';
import type { TTransaction } from '@/server/events';
import { invoiceStatusChanged } from './events';

type TFilter = { search?: string; status?: TInvoiceStatus };
type TNewItem = Omit<TInsertInvoiceItem, 'invoice_id'>;

const LOOKUP_LIMIT = 500;

function buildFilter({ search, status }: TFilter) {
	const keyword = search ? `%${search}%` : undefined;

	return and(
		status ? eq(InvoicesTable.status, status) : undefined,
		keyword ? or(ilike(InvoicesTable.number, keyword), ilike(InvoicesTable.customer_name, keyword)) : undefined,
	);
}

const isDraft = (id: string) => and(eq(InvoicesTable.id, id), eq(InvoicesTable.status, 'draft'));

const now = () => new Date().toISOString();

export class InvoiceRepository {
	async findAll({ page, limit, ...filter }: TFilter & { page: number; limit: number }) {
		return db.query.InvoicesTable.findMany({
			where: and(buildFilter(filter), await companyScope(InvoicesTable.company_id)),
			orderBy: (invoices, { desc }) => [desc(invoices.created_at)],
			limit,
			offset: (page - 1) * limit,
		});
	}

	async count(filter: TFilter): Promise<number> {
		const [result] = await db.select({ total: count() }).from(InvoicesTable).where(and(buildFilter(filter), await companyScope(InvoicesTable.company_id)));

		return result.total;
	}

	async findById(id: string) {
		return db.query.InvoicesTable.findFirst({
			where: and(eq(InvoicesTable.id, id), await companyScope(InvoicesTable.company_id)),
			with: { items: { orderBy: (items, { asc }) => [asc(items.position)] } },
		});
	}

	async create(data: TInsertInvoice, items: TNewItem[]): Promise<TSelectInvoice> {
		return db.transaction(async (tx) => {
			const [invoice] = await tx.insert(InvoicesTable).values(data).returning();
			await tx.insert(InvoiceItemsTable).values(items.map((item) => ({ ...item, invoice_id: invoice.id })));

			return invoice;
		});
	}

	/** Replaces a draft and its items. Returns `undefined` if the invoice is no longer a draft */
	async updateDraft(id: string, data: Partial<TInsertInvoice>, items: TNewItem[]) {
		return db.transaction(async (tx) => {
			const [invoice] = await tx
				.update(InvoicesTable)
				.set({ ...data, updated_at: now() })
				.where(isDraft(id))
				.returning();
			if (!invoice) return undefined;

			await tx.delete(InvoiceItemsTable).where(eq(InvoiceItemsTable.invoice_id, id));
			await tx.insert(InvoiceItemsTable).values(items.map((item) => ({ ...item, invoice_id: id })));

			return invoice;
		});
	}

	async deleteDraft(id: string): Promise<boolean> {
		const result = await db.delete(InvoicesTable).where(isDraft(id)).returning({ id: InvoicesTable.id });

		return result.length > 0;
	}

	/**
	 * Turns a draft into an issued invoice and assigns the next number of its year.
	 * The row lock plus the sequence upsert, in one transaction, keep numbers unique and gapless
	 * under concurrent requests. Returns `undefined` if the invoice is no longer a draft.
	 */
	async issue(id: string, data: Partial<TInsertInvoice>) {
		return db.transaction(async (tx) => {
			const [draft] = await tx.select().from(InvoicesTable).where(isDraft(id)).for('update');
			if (!draft) return undefined;

			const year = Number(draft.issue_date.slice(0, 4));
			const [sequence] = await tx
				.insert(InvoiceSequencesTable)
				.values({ year, last_number: 1 })
				.onConflictDoUpdate({
					target: InvoiceSequencesTable.year,
					set: { last_number: sql`${InvoiceSequencesTable.last_number} + 1` },
				})
				.returning();

			const [invoice] = await tx
				.update(InvoicesTable)
				.set({
					...data,
					status: 'issued',
					number: `INV-${year}-${String(sequence.last_number).padStart(4, '0')}`,
					updated_at: now(),
				})
				.where(eq(InvoicesTable.id, id))
				.returning();
			await invoiceStatusChanged.emit(tx, { invoice, from: draft.status });

			return invoice;
		});
	}

	/**
	 * Changes status only if the invoice is still in `from`, so concurrent actions cannot both win.
	 * `guard` runs while the row is locked and aborts the change by throwing.
	 */
	async transition(id: string, from: TInvoiceStatus, data: Partial<TInsertInvoice>, guard?: (tx: TTransaction) => Promise<void>) {
		return db.transaction(async (tx) => {
			const current = await this.lock(tx, id);
			if (current?.status !== from) return undefined;

			await guard?.(tx);

			return this.setStatus(tx, id, data);
		});
	}

	/** Locks the invoice row until the transaction ends */
	async lock(tx: TTransaction, id: string): Promise<TSelectInvoice | undefined> {
		const [invoice] = await tx.select().from(InvoicesTable).where(eq(InvoicesTable.id, id)).for('update');

		return invoice;
	}

	/** Every change of status after issuing goes through here, so listeners hear of all of them */
	async setStatus(tx: TTransaction, id: string, data: Partial<TInsertInvoice>) {
		const current = await this.lock(tx, id);
		const [invoice] = await tx
			.update(InvoicesTable)
			.set({ ...data, updated_at: now() })
			.where(eq(InvoicesTable.id, id))
			.returning();
		if (current && invoice.status !== current.status) await invoiceStatusChanged.emit(tx, { invoice, from: current.status });

		return invoice;
	}

	/** Every invoice still waiting to be paid, with only what the summary needs */
	async findIssued() {
		return db
			.select({
				id: InvoicesTable.id,
				number: InvoicesTable.number,
				customer_name: InvoicesTable.customer_name,
				currency: InvoicesTable.currency,
				total: InvoicesTable.total,
				due_date: InvoicesTable.due_date,
			})
			.from(InvoicesTable)
			.where(and(eq(InvoicesTable.status, 'issued'), await companyScope(InvoicesTable.company_id)))
			.orderBy(asc(InvoicesTable.due_date), asc(InvoicesTable.number));
	}

	// Lookups for the invoice form, so using it does not require customer/product permissions

	async findCustomerOptions() {
		return db
			.select({ id: ContactsTable.id, name: ContactsTable.name, company: ContactsTable.company, email: ContactsTable.email })
			.from(ContactsTable)
			.where(and(eq(ContactsTable.is_active, true), eq(ContactsTable.is_customer, true), await companyScope(ContactsTable.company_id, { shared: true })))
			.orderBy(asc(ContactsTable.name))
			.limit(LOOKUP_LIMIT);
	}

	async findProductOptions() {
		return db
			.select({
				id: ProductsTable.id,
				name: ProductsTable.name,
				sku: ProductsTable.sku,
				description: ProductsTable.description,
				unit: ProductsTable.unit,
				price: ProductsTable.price,
			})
			.from(ProductsTable)
			.where(and(eq(ProductsTable.is_active, true), await companyScope(ProductsTable.company_id, { shared: true })))
			.orderBy(asc(ProductsTable.name))
			.limit(LOOKUP_LIMIT);
	}
}

export const invoiceRepository = new InvoiceRepository();
