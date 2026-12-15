import * as t from 'drizzle-orm/pg-core';
import { pgTable } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { UsersTable } from '../../../server/databases/schemas/users.schema';

/**
 * A company, or a branch of one: a branch is a company with a `parent_id`.
 * currency, timezone, tax_id and is_taxable may stay empty on a branch, which then uses its parent's.
 */
export const CompaniesTable = pgTable(
	'companies',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		parent_id: t.uuid('parent_id').references((): t.AnyPgColumn => CompaniesTable.id, { onDelete: 'restrict' }),
		code: t.varchar('code', { length: 30 }).notNull().unique(),
		name: t.varchar('name', { length: 255 }).notNull(),
		legal_name: t.varchar('legal_name', { length: 255 }),
		legal_form: t.varchar('legal_form', { length: 30 }),
		tax_id: t.varchar('tax_id', { length: 30 }),
		is_taxable: t.boolean('is_taxable'),
		address: t.text('address'),
		phone: t.varchar('phone', { length: 30 }),
		email: t.varchar('email', { length: 255 }),
		logo_url: t.text('logo_url'),
		currency: t.varchar('currency', { length: 3 }),
		timezone: t.varchar('timezone', { length: 60 }),
		// Number format per kind of document, like {KODE}/INV/{YY}{MM}/{000}. Empty uses the parent's, then the default
		number_formats: t.jsonb('number_formats').$type<Record<string, string>>(),
		is_active: t.boolean('is_active').notNull().default(true),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [t.index('companies_parent_id_idx').on(table.parent_id)],
);

/** The companies a user may work in. Access to a company does not include its branches. */
export const UserCompaniesTable = pgTable(
	'user_companies',
	{
		user_id: t
			.uuid('user_id')
			.notNull()
			.references(() => UsersTable.id, { onDelete: 'cascade' }),
		company_id: t
			.uuid('company_id')
			.notNull()
			.references(() => CompaniesTable.id, { onDelete: 'cascade' }),
		is_default: t.boolean('is_default').notNull().default(false),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	},
	(table) => [
		t.primaryKey({ columns: [table.user_id, table.company_id] }),
		// A user has at most one default company
		t.uniqueIndex('user_companies_default_idx').on(table.user_id).where(sql`${table.is_default}`),
		t.index('user_companies_company_id_idx').on(table.company_id),
	],
);

/** Last number handed out per company, kind of document and period (year, month or `all`, by the format) */
export const DocumentSequencesTable = pgTable(
	'document_sequences',
	{
		company_id: t
			.uuid('company_id')
			.notNull()
			.references(() => CompaniesTable.id, { onDelete: 'restrict' }),
		doc_type: t.varchar('doc_type', { length: 30 }).notNull(),
		period: t.varchar('period', { length: 10 }).notNull(),
		last_number: t.integer('last_number').notNull(),
	},
	(table) => [t.primaryKey({ columns: [table.company_id, table.doc_type, table.period] })],
);

export type TInsertCompany = typeof CompaniesTable.$inferInsert;
export type TSelectCompany = typeof CompaniesTable.$inferSelect;
