import { relations } from 'drizzle-orm';
import * as t from 'drizzle-orm/pg-core';
import { pgEnum, pgTable } from 'drizzle-orm/pg-core';
import { CompaniesTable } from '../../company/server/schema';
import { UomsTable } from '../../uom/server/schema';

export const ProductCategoriesTable = pgTable('product_categories', {
	id: t.uuid('id').defaultRandom().primaryKey(),
	name: t.varchar('name', { length: 100 }).unique().notNull(),
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
});

export type TSelectProductCategory = typeof ProductCategoriesTable.$inferSelect;
export type TInsertProductCategory = typeof ProductCategoriesTable.$inferInsert;

export const productTypeEnum = pgEnum('product_type', ['product', 'service']);

export const ProductsTable = pgTable(
	'products',
	{
	id: t.uuid('id').defaultRandom().primaryKey(),
	type: productTypeEnum('type').notNull().default('product'),
	sku: t.varchar('sku', { length: 50 }).unique(),
	name: t.varchar('name', { length: 255 }).notNull(),
	description: t.text('description'),
	image_url: t.varchar('image_url', { length: 500 }),
	// Off until someone decides this item belongs on the public site
	show_on_website: t.boolean('show_on_website').notNull().default(false),
	// numeric, never float — this is money
	price: t.numeric('price', { precision: 15, scale: 2, mode: 'number' }).notNull().default(0),
	// The name of the unit at the time it was chosen; `unit_id` points to the unit table
	unit: t.varchar('unit', { length: 30 }),
	unit_id: t.uuid('unit_id').references(() => UomsTable.id, { onDelete: 'set null' }),
	// Empty: shared by every company. Filled: belongs to that company
	company_id: t.uuid('company_id').references(() => CompaniesTable.id, { onDelete: 'restrict' }),
	category_id: t.uuid('category_id').references(() => ProductCategoriesTable.id, { onDelete: 'set null' }),
	// Deactivate instead of delete once a product appears on transactions
	is_active: t.boolean('is_active').notNull().default(true),
	created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	created_by: t.varchar('created_by'),
	updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
	updated_by: t.varchar('updated_by'),
	},
	(table) => [t.index('products_company_id_idx').on(table.company_id)],
);

export const ProductsTableRelations = relations(ProductsTable, ({ one }) => {
	return {
		category: one(ProductCategoriesTable, { fields: [ProductsTable.category_id], references: [ProductCategoriesTable.id] }),
	};
});

export type TSelectProduct = typeof ProductsTable.$inferSelect;
export type TInsertProduct = typeof ProductsTable.$inferInsert;
