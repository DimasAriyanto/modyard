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

export const MediaAssetsTable = pgTable('media_assets', {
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
	alt_text: t.varchar('alt_text', { length: 255 }),
	...stamps,
});

export type TSelectMediaAsset = typeof MediaAssetsTable.$inferSelect;
