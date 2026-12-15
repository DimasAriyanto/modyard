import { bigint, index, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

/**
 * What changed, by whom and when. Only ever added to: nothing updates or deletes a row except `db:audit-prune`.
 * `company_id` and `actor_id` have no foreign keys, so a log outlives the company or user it mentions.
 */
export const AuditLogsTable = pgTable(
	'audit_logs',
	{
		id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
		// Empty for what belongs to no company (users, settings)
		company_id: uuid('company_id'),
		entity: varchar('entity', { length: 40 }).notNull(),
		entity_id: uuid('entity_id').notNull(),
		action: varchar('action', { length: 30 }).notNull(),
		// Update: { field: { from, to } } for the fields that changed. Create and delete: { field: value }
		changes: jsonb('changes').$type<Record<string, unknown>>().notNull(),
		// Empty for work outside a request (scripts, seeds)
		actor_id: uuid('actor_id'),
		created_at: timestamp('created_at', { mode: 'string' }).notNull().defaultNow(),
	},
	(table) => [
		// The history of one record
		index('audit_logs_entity_idx').on(table.entity, table.entity_id, table.created_at),
		// The log of one company, newest first
		index('audit_logs_company_idx').on(table.company_id, table.created_at),
	],
);

export type TSelectAuditLog = typeof AuditLogsTable.$inferSelect;
