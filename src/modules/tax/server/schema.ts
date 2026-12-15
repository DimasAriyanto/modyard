import * as t from 'drizzle-orm/pg-core';
import { pgTable } from 'drizzle-orm/pg-core';
// Relative import: drizzle-kit does not resolve the `@/` alias
import { CompaniesTable } from '../../company/server/schema';

/** A tax rate to pick on an invoice. An invoice keeps the rate it was made with, so changing it later changes nothing already issued. */
export const TaxesTable = pgTable(
	'taxes',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		name: t.varchar('name', { length: 255 }).notNull(),
		rate: t.numeric('rate', { precision: 5, scale: 2, mode: 'number' }).notNull(),
		description: t.text('description'),
		// Empty means every company can use it
		company_id: t.uuid('company_id').references(() => CompaniesTable.id, { onDelete: 'restrict' }),
		// Chosen first on a new invoice; at most one per company (and one among the shared ones)
		is_default: t.boolean('is_default').notNull().default(false),
		is_active: t.boolean('is_active').notNull().default(true),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [t.index('taxes_company_id_idx').on(table.company_id)],
);

export type TInsertTax = typeof TaxesTable.$inferInsert;
export type TSelectTax = typeof TaxesTable.$inferSelect;
