import * as t from 'drizzle-orm/pg-core';
import { pgEnum, pgTable } from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit does not resolve the `@/` alias
import { CompaniesTable } from '../../company/server/schema';
import { ContactsTable } from '../../contact/server/schema';
import { InvoicesTable } from '../../invoice/server/schema';
import { ProductsTable } from '../../product/server/schema';

export const rentalStatusEnum = pgEnum('rental_status', ['pending', 'confirmed', 'active', 'returned', 'cancelled']);

const money = (name: string) => t.numeric(name, { precision: 15, scale: 2, mode: 'number' }).notNull().default(0);

/**
 * A product rented out by the day ("rental item" on screen). `quantity` is how many identical ones are owned.
 * Name and description are the product's. A product in use here cannot be deleted, only deactivated.
 */
export const RentalUnitsTable = pgTable('rental_units', {
	id: t.uuid('id').defaultRandom().primaryKey(),
	product_id: t.uuid('product_id').unique().references(() => ProductsTable.id, { onDelete: 'restrict' }),
	// Unused since version 3 (the product holds both). Kept so no data is lost; drop in a later version
	name: t.varchar('name', { length: 150 }),
	description: t.text('description'),
	daily_rate: money('daily_rate'),
	quantity: t.integer('quantity').notNull().default(1),
	is_active: t.boolean('is_active').notNull().default(true),
	// Empty means every company can rent it out
	company_id: t.uuid('company_id').references(() => CompaniesTable.id, { onDelete: 'restrict' }),
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
});

export const RentalsTable = pgTable(
	'rentals',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		company_id: t
			.uuid('company_id')
			.notNull()
			.references(() => CompaniesTable.id, { onDelete: 'restrict' }),
		status: rentalStatusEnum('status').notNull().default('pending'),
		unit_id: t
			.uuid('unit_id')
			.notNull()
			.references(() => RentalUnitsTable.id, { onDelete: 'restrict' }),
		customer_id: t
			.uuid('customer_id')
			.notNull()
			.references(() => ContactsTable.id, { onDelete: 'restrict' }),
		quantity: t.integer('quantity').notNull(),
		start_date: t.date('start_date', { mode: 'string' }).notNull(),
		// The agreed return date; that day itself is not charged
		end_date: t.date('end_date', { mode: 'string' }).notNull(),
		returned_on: t.date('returned_on', { mode: 'string' }),
		// The agreed rate, which may differ from the unit's current one
		daily_rate: money('daily_rate'),
		currency: t.varchar('currency', { length: 3 }).notNull(),
		notes: t.text('notes'),
		// Cleared by the database when a draft invoice is deleted
		invoice_id: t.uuid('invoice_id').references(() => InvoicesTable.id, { onDelete: 'set null' }),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [
		t.index('rentals_unit_status_idx').on(table.unit_id, table.status),
		t.index('rentals_status_end_idx').on(table.status, table.end_date),
		t.index('rentals_customer_id_idx').on(table.customer_id),
		t.index('rentals_company_id_idx').on(table.company_id),
	],
);

export type TSelectUnit = typeof RentalUnitsTable.$inferSelect;
export type TInsertUnit = typeof RentalUnitsTable.$inferInsert;
export type TSelectRental = typeof RentalsTable.$inferSelect;
export type TInsertRental = typeof RentalsTable.$inferInsert;
