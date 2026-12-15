import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import type { TTransaction } from '@/server/events';
import { currentUserId } from '@/server/request-user';

/** Longer text is cut, so one long note does not make every log row large */
export const MAX_TEXT = 500;

// Never worth logging: bookkeeping columns the database or a service fills in
const BOOKKEEPING = new Set(['updated_at', 'updated_by', 'created_at', 'created_by']);
// Never logged, whatever the table calls them
const SECRET = /password|token|secret|otp/i;

type TRecord = Record<string, unknown>;

/** Keeps what is worth logging: no bookkeeping, no secrets, and long text cut short */
export function clean(record: TRecord, only?: readonly string[]): TRecord {
	const kept: TRecord = {};

	for (const [key, value] of Object.entries(record)) {
		if (BOOKKEEPING.has(key) || SECRET.test(key) || (only && !only.includes(key))) continue;
		kept[key] = typeof value === 'string' && value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
	}

	return kept;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** `{ field: { from, to } }` for the fields that differ; empty when nothing worth logging changed */
export function diff(before: TRecord, after: TRecord): Record<string, { from: unknown; to: unknown }> {
	const [from, to] = [clean(before), clean(after)];
	const changes: Record<string, { from: unknown; to: unknown }> = {};

	for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
		if (!same(from[key], to[key])) changes[key] = { from: from[key] ?? null, to: to[key] ?? null };
	}

	return changes;
}

type TEntry = {
	/** What was changed, like `invoice` */
	entity: string;
	entityId: string;
	/** Like `create`, `update`, `delete`, or the new status */
	action: string;
	companyId?: string | null;
	/** The record before the change: leave out for a new record */
	before?: TRecord;
	/** The record after the change: leave out for a deleted record */
	after?: TRecord;
	/** For a new or deleted record, the fields worth keeping; the whole record when left out */
	fields?: readonly string[];
	/** Who did it; the signed-in user of the request when left out */
	actorId?: string | null;
};

/**
 * Writes one log row. Call it inside the transaction that makes the change, so a change that is rolled
 * back leaves no log. An update that changed nothing worth logging writes nothing.
 */
export async function recordAudit(tx: TTransaction | typeof db, entry: TEntry) {
	const { before, after } = entry;
	const changes = before && after ? diff(before, after) : clean((after ?? before ?? {}) as TRecord, entry.fields);
	if (!Object.keys(changes).length) return;

	await tx.insert(AuditLogsTable).values({
		company_id: entry.companyId ?? null,
		entity: entry.entity,
		entity_id: entry.entityId,
		action: entry.action,
		changes,
		actor_id: entry.actorId === undefined ? currentUserId() : entry.actorId,
	});
}
