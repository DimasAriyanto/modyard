import { z } from 'zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-03-31');

/** What the audit log can be narrowed to. Without `entity_id` or `from`, only the last 30 days are shown. */
export const auditLogQuerySchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	limit: z.coerce.number().int().min(1).max(100).default(20),
	/** Matches the kind of record, the action, or the name or email of who did it */
	search: z.string().trim().max(100).optional(),
	entity: z.string().trim().max(40).optional(),
	entity_id: z.string().uuid('Invalid ID').optional(),
	action: z.string().trim().max(30).optional(),
	actor_id: z.string().uuid('Invalid ID').optional(),
	from: date.optional(),
	to: date.optional(),
});

export type TAuditLogQuery = z.input<typeof auditLogQuerySchema>;

/** One change: `{ field: { from, to } }` for an update, `{ field: value }` for a new or deleted record */
export type TAuditChanges = Record<string, unknown>;

export type TAuditLog = {
	id: number;
	company_id: string | null;
	entity: string;
	entity_id: string;
	action: string;
	changes: TAuditChanges;
	actor_id: string | null;
	actor_name: string | null;
	actor_email: string | null;
	created_at: string;
};
