import { relations } from 'drizzle-orm';
import * as t from 'drizzle-orm/pg-core';
import { pgTable } from 'drizzle-orm/pg-core';
// Relative import: drizzle-kit does not resolve the `@/` alias
import { CompaniesTable } from '../../company/server/schema';
import { InvoicesTable } from '../../invoice/server/schema';
import type { TPaymentMethod } from '../contracts';

export const PaymentsTable = pgTable(
	'payments',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		number: t.varchar('number', { length: 30 }).notNull(),
		// The company of the invoice, kept here so receipt numbers can be counted and unique per company
		company_id: t
			.uuid('company_id')
			.notNull()
			.references(() => CompaniesTable.id, { onDelete: 'restrict' }),
		invoice_id: t
			.uuid('invoice_id')
			.notNull()
			.references(() => InvoicesTable.id, { onDelete: 'restrict' }),
		paid_on: t.date('paid_on', { mode: 'string' }).notNull(),
		amount: t.numeric('amount', { precision: 15, scale: 2, mode: 'number' }).notNull(),
		// Plain varchar rather than an enum, so adding a method needs no migration
		method: t.varchar('method', { length: 30 }).$type<TPaymentMethod>().notNull(),
		reference: t.varchar('reference', { length: 100 }),
		note: t.text('note'),
		// Payments are never deleted: a mistake is voided and stays on record
		voided_at: t.timestamp('voided_at', { mode: 'string' }),
		voided_by: t.varchar('voided_by'),
		void_reason: t.text('void_reason'),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
	},
	(table) => [t.index('payments_invoice_id_idx').on(table.invoice_id), t.unique('payments_company_number_unique').on(table.company_id, table.number)],
);

/** Replaced by `document_sequences`; kept until a later version drops it, so no data is lost in the move */
export const PaymentSequencesTable = pgTable('payment_sequences', {
	year: t.integer('year').primaryKey(),
	last_number: t.integer('last_number').notNull(),
});

export const PaymentsTableRelations = relations(PaymentsTable, ({ one }) => {
	return {
		invoice: one(InvoicesTable, { fields: [PaymentsTable.invoice_id], references: [InvoicesTable.id] }),
	};
});

export type TSelectPayment = typeof PaymentsTable.$inferSelect;
export type TInsertPayment = typeof PaymentsTable.$inferInsert;
