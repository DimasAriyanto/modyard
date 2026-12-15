import { relations } from 'drizzle-orm';
import * as t from 'drizzle-orm/pg-core';
import { pgEnum, pgTable } from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit does not resolve the `@/` alias
import { CompaniesTable } from '../../company/server/schema';
import { ContactsTable } from '../../contact/server/schema';
import { TaxesTable } from '../../tax/server/schema';
import { ProductsTable } from '../../product/server/schema';

export const invoiceStatusEnum = pgEnum('invoice_status', ['draft', 'issued', 'paid', 'void']);

const money = (name: string) => t.numeric(name, { precision: 15, scale: 2, mode: 'number' }).notNull().default(0);

export const InvoicesTable = pgTable(
	'invoices',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		// Assigned when the invoice is issued, so deleted drafts leave no gaps
		number: t.varchar('number', { length: 30 }),
		status: invoiceStatusEnum('status').notNull().default('draft'),
		// The company the invoice belongs to; what it uses (customer, products) is that company's or shared
		company_id: t
			.uuid('company_id')
			.notNull()
			.references(() => CompaniesTable.id, { onDelete: 'restrict' }),
		customer_id: t
			.uuid('customer_id')
			.notNull()
			.references(() => ContactsTable.id, { onDelete: 'restrict' }),
		// Snapshot: an issued invoice must not change when the customer record does
		customer_name: t.varchar('customer_name', { length: 255 }).notNull(),
		customer_email: t.varchar('customer_email', { length: 255 }),
		customer_phone: t.varchar('customer_phone', { length: 30 }),
		customer_address: t.text('customer_address'),
		issue_date: t.date('issue_date', { mode: 'string' }).notNull(),
		due_date: t.date('due_date', { mode: 'string' }),
		currency: t.varchar('currency', { length: 3 }).notNull(),
		subtotal: money('subtotal'),
		discount: money('discount'),
		// The rate as it was when the invoice was made; `tax_id` only says which tax it came from
		tax_rate: t.numeric('tax_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
		tax_id: t.uuid('tax_id').references(() => TaxesTable.id, { onDelete: 'set null' }),
		tax_amount: money('tax_amount'),
		total: money('total'),
		notes: t.text('notes'),
		paid_at: t.timestamp('paid_at', { mode: 'string' }),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [t.index('invoices_customer_id_idx').on(table.customer_id), t.index('invoices_company_id_idx').on(table.company_id),
		// Numbers are counted per company, so two companies may use the same number
		t.unique('invoices_company_number_unique').on(table.company_id, table.number),
	],
);

export const InvoiceItemsTable = pgTable(
	'invoice_items',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		invoice_id: t
			.uuid('invoice_id')
			.notNull()
			.references(() => InvoicesTable.id, { onDelete: 'cascade' }),
		// Reference only — name, unit and price below are the snapshot that counts
		product_id: t.uuid('product_id').references(() => ProductsTable.id, { onDelete: 'set null' }),
		name: t.varchar('name', { length: 255 }).notNull(),
		description: t.text('description'),
		unit: t.varchar('unit', { length: 30 }),
		quantity: t.numeric('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
		unit_price: money('unit_price'),
		total: money('total'),
		position: t.integer('position').notNull().default(0),
	},
	(table) => [t.index('invoice_items_invoice_id_idx').on(table.invoice_id)],
);

/** Replaced by `document_sequences`; kept until a later version drops it, so no data is lost in the move */
export const InvoiceSequencesTable = pgTable('invoice_sequences', {
	year: t.integer('year').primaryKey(),
	last_number: t.integer('last_number').notNull(),
});

export const InvoicesTableRelations = relations(InvoicesTable, ({ many }) => {
	return {
		items: many(InvoiceItemsTable),
	};
});

export const InvoiceItemsTableRelations = relations(InvoiceItemsTable, ({ one }) => {
	return {
		invoice: one(InvoicesTable, { fields: [InvoiceItemsTable.invoice_id], references: [InvoicesTable.id] }),
	};
});

export type TSelectInvoice = typeof InvoicesTable.$inferSelect;
export type TInsertInvoice = typeof InvoicesTable.$inferInsert;
export type TInsertInvoiceItem = typeof InvoiceItemsTable.$inferInsert;
