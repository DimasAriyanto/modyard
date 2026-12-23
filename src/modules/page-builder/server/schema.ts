import { relations, sql } from 'drizzle-orm';
import * as t from 'drizzle-orm/pg-core';
import { pgEnum, pgTable } from 'drizzle-orm/pg-core';
import type { TCollectionItem, TPageDocument } from '../contracts';
import type { TMenuItem, TSeoFields } from '../site-contracts';
import { MediaAssetsTable } from '@/server/databases/schemas/media.schema';
import type { TAnswer, TFormField } from '../form-contracts';

export const pageStatusEnum = pgEnum('page_status', ['draft', 'published', 'archived']);
export const pageTypeEnum = pgEnum('page_type', ['page', 'post']);
export const contentStatusEnum = pgEnum('content_status', ['draft', 'published', 'archived']);
export const collectionKindEnum = pgEnum('collection_kind', ['album', 'download']);

const stamps = {
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
};

export const CategoriesTable = pgTable(
	'content_categories',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		locale: t.varchar('locale', { length: 10 }).notNull(),
		// The same value for the versions of one category in different languages
		translation_group: t.uuid('translation_group').defaultRandom().notNull(),
		parent_id: t.uuid('parent_id').references((): t.AnyPgColumn => CategoriesTable.id, { onDelete: 'set null' }),
		name: t.varchar('name', { length: 180 }).notNull(),
		slug: t.varchar('slug', { length: 200 }).notNull(),
		description: t.varchar('description', { length: 500 }),
		is_active: t.boolean('is_active').notNull().default(true),
		...stamps,
	},
	(table) => [
		t.uniqueIndex('content_categories_locale_slug_idx').on(table.locale, table.slug),
		t.uniqueIndex('content_categories_translation_locale_idx').on(table.translation_group, table.locale),
	],
);

/** The draft being edited. Visitors see the copy in `PageVersionsTable` */
export const PagesTable = pgTable(
	'pages',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		/** Posts are built, saved and published exactly like pages */
		type: pageTypeEnum('type').notNull().default('page'),
		locale: t.varchar('locale', { length: 10 }).notNull(),
		/** The same content in other languages carries the same value */
		translation_group: t.uuid('translation_group').defaultRandom().notNull(),
		title: t.varchar('title', { length: 200 }).notNull(),
		slug: t.varchar('slug', { length: 120 }).notNull(),
		category_id: t.uuid('category_id').references(() => CategoriesTable.id, { onDelete: 'set null' }),
		cover_url: t.text('cover_url'),
		is_home: t.boolean('is_home').notNull().default(false),
		/** Set for the pages the website itself needs, such as the one shown when an address is not found. Such a page has no address of its own and is not listed with the others */
		system_role: t.varchar('system_role', { length: 30 }),
		status: pageStatusEnum('status').notNull().default('draft'),
		seo_description: t.varchar('seo_description', { length: 300 }),
		document: t.jsonb('document').$type<TPageDocument>().notNull(),
		// Counts document saves, to detect that someone else saved in between
		revision: t.integer('revision').notNull().default(1),
		published_version: t.integer('published_version'),
		published_at: t.timestamp('published_at', { mode: 'string' }),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [
		t.uniqueIndex('pages_type_locale_slug_idx').on(table.type, table.locale, table.slug),
		t.uniqueIndex('pages_translation_locale_idx').on(table.translation_group, table.locale),
		// One home page per language
		t.uniqueIndex('pages_home_locale_idx').on(table.locale).where(sql`${table.is_home}`),
		// One page of each role per language
		t.uniqueIndex('pages_system_role_locale_idx').on(table.system_role, table.locale).where(sql`${table.system_role} is not null`),
	],
);

/** One row per publish, never changed afterwards */
export const PageVersionsTable = pgTable(
	'page_versions',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		page_id: t.uuid('page_id').notNull().references(() => PagesTable.id, { onDelete: 'cascade' }),
		version: t.integer('version').notNull(),
		title: t.varchar('title', { length: 200 }).notNull(),
		seo_description: t.varchar('seo_description', { length: 300 }),
		document: t.jsonb('document').$type<TPageDocument>().notNull(),
		/** The words of the version as one plain text (`searchTextOf`), what the website search reads. Empty for versions from before it existed until the module upgrade fills it */
		search_text: t.text('search_text').notNull().default(''),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
	},
	(table) => [
		t.uniqueIndex('page_versions_page_version_idx').on(table.page_id, table.version),
		// `simple` keeps every word as typed, in any language, and exists on every Postgres
		t.index('page_versions_search_idx').using('gin', sql`to_tsvector('simple', ${table.search_text})`),
	],
);

/** Gallery albums and download collections: a titled, publishable list of files */
export const CollectionsTable = pgTable(
	'content_collections',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		kind: collectionKindEnum('kind').notNull(),
		locale: t.varchar('locale', { length: 10 }).notNull(),
		// The same value for the versions of one collection in different languages
		translation_group: t.uuid('translation_group').defaultRandom().notNull(),
		title: t.varchar('title', { length: 220 }).notNull(),
		slug: t.varchar('slug', { length: 120 }).notNull(),
		subtitle: t.varchar('subtitle', { length: 220 }),
		description: t.text('description'),
		activity_date: t.date('activity_date', { mode: 'string' }),
		location: t.varchar('location', { length: 220 }),
		status: contentStatusEnum('status').notNull().default('draft'),
		items: t.jsonb('items').$type<TCollectionItem[]>().notNull().default([]),
		...stamps,
	},
	(table) => [
		t.uniqueIndex('content_collections_kind_locale_slug_idx').on(table.kind, table.locale, table.slug),
		t.uniqueIndex('content_collections_translation_locale_idx').on(table.translation_group, table.locale),
	],
);

/**
 * Replaced by `media_usage` in the core (version 5 copies the rows). Nothing writes here any more; the table stays until
 * a later version drops it, so the copy can be repeated and nothing is lost if an upgrade has to run again
 */
export const PageMediaUsageTable = pgTable(
	'page_media_usage',
	{
		page_id: t.uuid('page_id').notNull().references(() => PagesTable.id, { onDelete: 'cascade' }),
		asset_id: t.uuid('asset_id').notNull().references(() => MediaAssetsTable.id, { onDelete: 'cascade' }),
		/** Where in the page: `cover` or the path of the setting inside the document, such as `sections.0.columns.1.elements.2.content.url` */
		field: t.varchar('field', { length: 300 }).notNull(),
	},
	(table) => [t.primaryKey({ columns: [table.page_id, table.asset_id, table.field] }), t.index('page_media_usage_asset_idx').on(table.asset_id)],
);

export const PagesTableRelations = relations(PagesTable, ({ many }) => ({ versions: many(PageVersionsTable) }));

export const PageVersionsTableRelations = relations(PageVersionsTable, ({ one }) => ({
	page: one(PagesTable, { fields: [PageVersionsTable.page_id], references: [PagesTable.id] }),
}));

export type TSelectPage = typeof PagesTable.$inferSelect;
export type TInsertPage = typeof PagesTable.$inferInsert;

/** One menu of the public site. The whole tree is saved at once, so it lives in one column */
export const MenuGroupsTable = pgTable(
	'menu_groups',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		locale: t.varchar('locale', { length: 10 }).notNull(),
		placement: t.varchar('placement', { length: 40 }).notNull(),
		title: t.varchar('title', { length: 160 }).notNull(),
		description: t.varchar('description', { length: 500 }),
		is_active: t.boolean('is_active').notNull().default(true),
		items: t.jsonb('items').$type<TMenuItem[]>().notNull().default([]),
		revision: t.integer('revision').notNull().default(1),
		...stamps,
	},
	(table) => [t.uniqueIndex('menu_groups_locale_placement_idx').on(table.locale, table.placement)],
);

export const SeoEntriesTable = pgTable(
	'seo_entries',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		locale: t.varchar('locale', { length: 10 }).notNull(),
		target_type: t.varchar('target_type', { length: 10 }).notNull(),
		/** Empty for the global entry, so the unique index covers it too */
		target_id: t.varchar('target_id', { length: 36 }).notNull().default(''),
		fields: t.jsonb('fields').$type<TSeoFields>().notNull(),
		...stamps,
	},
	(table) => [t.uniqueIndex('seo_entries_target_idx').on(table.locale, table.target_type, table.target_id)],
);

/** Theme and website information */
export const SiteSettingsTable = pgTable('site_settings', {
	key: t.varchar('key', { length: 50 }).primaryKey(),
	value: t.jsonb('value').notNull(),
	...stamps,
});

// ---------- forms ----------

export const FormsTable = pgTable('forms', {
	id: t.uuid('id').defaultRandom().primaryKey(),
	name: t.varchar('name', { length: 150 }).notNull(),
	locale: t.varchar('locale', { length: 10 }).notNull(),
	fields: t.jsonb('fields').$type<TFormField[]>().notNull(),
	submit_label: t.varchar('submit_label', { length: 60 }).notNull(),
	success_message: t.varchar('success_message', { length: 500 }).notNull(),
	notify_email: t.varchar('notify_email', { length: 255 }),
	is_active: t.boolean('is_active').notNull().default(true),
	...stamps,
});

/** What visitors sent. A form with submissions cannot be deleted, only switched off */
export const FormSubmissionsTable = pgTable(
	'form_submissions',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		form_id: t.uuid('form_id').notNull().references(() => FormsTable.id, { onDelete: 'restrict' }),
		answers: t.jsonb('answers').$type<TAnswer[]>().notNull(),
		page: t.varchar('page', { length: 300 }),
		read_at: t.timestamp('read_at', { mode: 'string' }),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	},
	(table) => [t.index('form_submissions_form_id_idx').on(table.form_id), t.index('form_submissions_created_at_idx').on(table.created_at)],
);

/** An old address that leads to a new one. The address is kept without its language prefix, as pages are */
export const RedirectsTable = pgTable(
	'redirects',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		locale: t.varchar('locale', { length: 10 }).notNull(),
		from_path: t.varchar('from_path', { length: 300 }).notNull(),
		to_path: t.varchar('to_path', { length: 500 }).notNull(),
		permanent: t.boolean('permanent').notNull().default(true),
		/** Made by the app when a page address changed, rather than typed by a person */
		is_automatic: t.boolean('is_automatic').notNull().default(false),
		...stamps,
	},
	(table) => [t.uniqueIndex('redirects_locale_from_idx').on(table.locale, table.from_path)],
);
