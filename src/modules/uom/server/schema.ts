import * as t from 'drizzle-orm/pg-core';
import { pgTable } from 'drizzle-orm/pg-core';

/**
 * A unit of measure: piece, hour, kilogram. A unit may be a multiple of a base unit
 * (1 dozen = 12 pieces); a base unit has no base of its own.
 */
export const UomsTable = pgTable(
	'uoms',
	{
		id: t.uuid('id').defaultRandom().primaryKey(),
		name: t.varchar('name', { length: 50 }).notNull().unique(),
		description: t.text('description'),
		// This unit = `factor` × the base unit. Both empty for a base unit
		base_id: t.uuid('base_id').references((): t.AnyPgColumn => UomsTable.id, { onDelete: 'restrict' }),
		factor: t.numeric('factor', { precision: 14, scale: 4, mode: 'number' }),
		is_active: t.boolean('is_active').notNull().default(true),
		created_at: t.timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
		created_by: t.varchar('created_by'),
		updated_at: t.timestamp('updated_at', { mode: 'string' }).notNull().defaultNow(),
		updated_by: t.varchar('updated_by'),
	},
	(table) => [t.index('uoms_base_id_idx').on(table.base_id)],
);

export type TInsertUom = typeof UomsTable.$inferInsert;
export type TSelectUom = typeof UomsTable.$inferSelect;
