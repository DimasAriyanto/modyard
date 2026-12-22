import { pgTable } from 'drizzle-orm/pg-core';
import * as t from 'drizzle-orm/pg-core';

const stamps = {
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
};

export const MediaFoldersTable = pgTable('media_folders', {
	id: t.uuid('id').defaultRandom().primaryKey(),
	parent_id: t.uuid('parent_id').references((): t.AnyPgColumn => MediaFoldersTable.id, { onDelete: 'cascade' }),
	name: t.varchar('name', { length: 120 }).notNull(),
	...stamps,
});

export const MediaAssetsTable = pgTable(
	'media_assets',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		folder_id: t.uuid('folder_id').references(() => MediaFoldersTable.id, { onDelete: 'set null' }),
		name: t.varchar('name', { length: 255 }).notNull(),
		url: t.text('url').notNull(),
		/** Where the storage driver keeps it, needed to delete the file */
		path: t.text('path').notNull(),
		/** The storage driver that keeps the file, so it is found again after the active driver changes. Empty only before it was recorded */
		driver: t.varchar('driver', { length: 20 }),
		mime_type: t.varchar('mime_type', { length: 120 }).notNull(),
		size: t.integer('size').notNull(),
		/** SHA-256 of the content, so the same file is not stored twice. Empty for files from before it was recorded */
		hash: t.varchar('hash', { length: 64 }),
		alt_text: t.varchar('alt_text', { length: 255 }),
		...stamps,
	},
	(table) => [t.index('media_assets_hash_idx').on(table.hash)],
);

/**
 * Where the files of the library are used. Whoever owns a record that holds file addresses writes its rows when it saves
 * the record, so the library can answer "where is this file used" without reading every table. The source has no foreign
 * key because it can be a record of any module; its owner clears the rows when it deletes the record.
 */
export const MediaUsageTable = pgTable(
	'media_usage',
	{
		/** What kind of record uses the file, such as `page` */
		source_type: t.varchar('source_type', { length: 40 }).notNull(),
		/** The id of the record, or the name of a setting. Text, since not every source has a uuid */
		source_id: t.varchar('source_id', { length: 64 }).notNull(),
		asset_id: t.uuid('asset_id').notNull().references(() => MediaAssetsTable.id, { onDelete: 'cascade' }),
		/** Where in the record: the name of the field, or the path of the setting inside a document */
		field: t.varchar('field', { length: 300 }).notNull(),
	},
	(table) => [
		t.primaryKey({ columns: [table.source_type, table.source_id, table.asset_id, table.field] }),
		t.index('media_usage_asset_idx').on(table.asset_id),
	],
);

export type TSelectMediaAsset = typeof MediaAssetsTable.$inferSelect;
