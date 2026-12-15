import * as t from 'drizzle-orm/pg-core';
import { pgTable } from 'drizzle-orm/pg-core';

export const ContactsTable = pgTable('contacts', {
	id: t.uuid('id').defaultRandom().primaryKey(),
	name: t.varchar('name', { length: 255 }).notNull(),
	email: t.varchar('email', { length: 255 }).unique(),
	phone: t.varchar('phone', { length: 30 }),
	company: t.varchar('company', { length: 255 }),
	address: t.text('address'),
	notes: t.text('notes'),
	// What this contact is to us; one contact can be both
	is_customer: t.boolean('is_customer').notNull().default(true),
	is_supplier: t.boolean('is_supplier').notNull().default(false),
	// Deactivate instead of delete once a contact has transaction history
	is_active: t.boolean('is_active').notNull().default(true),
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
});

export type TSelectContact = typeof ContactsTable.$inferSelect;
export type TInsertContact = typeof ContactsTable.$inferInsert;
