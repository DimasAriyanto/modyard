import * as t from 'drizzle-orm/pg-core';
import { pgEnum, pgTable } from 'drizzle-orm/pg-core';
// Relative imports: drizzle-kit does not resolve the `@/` alias
import { CompaniesTable } from '../../company/server/schema';
import type { TBusinessHour } from '../../../contracts/setting';
import { ContactsTable } from '../../contact/server/schema';
import { InvoicesTable } from '../../invoice/server/schema';
import { ProductsTable } from '../../product/server/schema';

export const appointmentStatusEnum = pgEnum('appointment_status', ['pending', 'confirmed', 'completed', 'cancelled', 'no_show']);

/** Whatever can only serve one booking at a time: a staff member, room, chair or field */
export const AppointmentResourcesTable = pgTable('appointment_resources', {
	id: t.uuid('id').defaultRandom().primaryKey(),
	name: t.varchar('name', { length: 100 }).unique().notNull(),
	description: t.text('description'),
	hours: t.jsonb('hours').$type<TBusinessHour[]>().notNull(),
	is_active: t.boolean('is_active').notNull().default(true),
	// Empty means every company can book it
	company_id: t.uuid('company_id').references(() => CompaniesTable.id, { onDelete: 'restrict' }),
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
});

export const AppointmentsTable = pgTable(
	'appointments',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		company_id: t
			.uuid('company_id')
			.notNull()
			.references(() => CompaniesTable.id, { onDelete: 'restrict' }),
		status: appointmentStatusEnum('status').notNull().default('pending'),
		resource_id: t
			.uuid('resource_id')
			.notNull()
			.references(() => AppointmentResourcesTable.id, { onDelete: 'restrict' }),
		customer_id: t
			.uuid('customer_id')
			.notNull()
			.references(() => ContactsTable.id, { onDelete: 'restrict' }),
		// Reference only — name and price below are what was agreed
		product_id: t.uuid('product_id').references(() => ProductsTable.id, { onDelete: 'set null' }),
		service_name: t.varchar('service_name', { length: 255 }).notNull(),
		price: t.numeric('price', { precision: 15, scale: 2, mode: 'number' }).notNull().default(0),
		currency: t.varchar('currency', { length: 3 }).notNull(),
		// Wall-clock date and times in the business' timezone
		date: t.date('date', { mode: 'string' }).notNull(),
		start_time: t.varchar('start_time', { length: 5 }).notNull(),
		end_time: t.varchar('end_time', { length: 5 }).notNull(),
		notes: t.text('notes'),
		// Cleared by the database when a draft invoice is deleted
		invoice_id: t.uuid('invoice_id').references(() => InvoicesTable.id, { onDelete: 'set null' }),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [
		t.index('appointments_resource_date_idx').on(table.resource_id, table.date),
		t.index('appointments_date_idx').on(table.date),
		t.index('appointments_customer_id_idx').on(table.customer_id),
		t.index('appointments_company_id_idx').on(table.company_id),
	],
);

export type TSelectResource = typeof AppointmentResourcesTable.$inferSelect;
export type TInsertResource = typeof AppointmentResourcesTable.$inferInsert;
export type TSelectAppointment = typeof AppointmentsTable.$inferSelect;
export type TInsertAppointment = typeof AppointmentsTable.$inferInsert;
