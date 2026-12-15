import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { call, createUser, fails, ok } from './helpers';

type TRow = { id: number; entity: string; entity_id: string; action: string; company_id: string | null; actor_name: string | null };

let north: { user: Awaited<ReturnType<typeof createUser>>; headers: Record<string, string> };
let northId: string;
let southId: string;
const northRecord = crypto.randomUUID();
const southRecord = crypto.randomUUID();
const sharedRecord = crypto.randomUUID();

before(async () => {
	[northId, southId] = [(await ok('POST', '/companies', { code: 'AU-N', name: 'North' })).id, (await ok('POST', '/companies', { code: 'AU-S', name: 'South' })).id];
	const user = await createUser('audit-reader', ['menu.audit.view']);
	await ok('PUT', `/companies/${northId}/users`, { users: [{ user_id: user.id }] });
	north = { user, headers: { 'x-company': northId } };

	const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
	await db.insert(AuditLogsTable).values([
		{ company_id: northId, entity: 'widget', entity_id: northRecord, action: 'create', changes: { name: 'N1' }, actor_id: user.id },
		{ company_id: northId, entity: 'widget', entity_id: northRecord, action: 'update', changes: { name: { from: 'N1', to: 'N2' } }, actor_id: user.id },
		{ company_id: northId, entity: 'widget', entity_id: northRecord, action: 'create', changes: { name: 'ancient' }, created_at: old.replace('T', ' ').replace('Z', '') },
		{ company_id: southId, entity: 'widget', entity_id: southRecord, action: 'create', changes: { name: 'S1' } },
		{ company_id: null, entity: 'widget', entity_id: sharedRecord, action: 'create', changes: { name: 'Shared' } },
	]);
});

const logs = async (query = '', actor = north) => {
	const response = await call('GET', `/audit-logs?entity=widget${query}`, undefined, actor.user, actor.headers);
	assert.equal(response.status, 200, JSON.stringify(response.data));
	return response.data as TRow[];
};

test('a user sees the log of the company they work in, newest first, with who did it', async () => {
	const rows = await logs();
	// Its own company's log, and the log of shared records, which belong to no company
	assert.deepEqual(rows.map((row) => row.action), ['create', 'update', 'create']);
	assert.ok(rows.every((row) => row.company_id === northId || row.company_id === null));
	assert.ok(rows[0].actor_name !== undefined);
});

test('the log of one record has no date limit; a wider one shows the last 30 days', async () => {
	assert.equal((await logs(`&entity_id=${northRecord}`)).length, 3);
	assert.equal((await logs()).length, 3);
	assert.equal((await logs('&from=2000-01-01')).length, 4);
});

test('another company\'s log is not visible, even by asking for its record', async () => {
	assert.deepEqual(await logs(`&entity_id=${southRecord}`), []);
});

test('the log can be narrowed by action, and bad filters are refused', async () => {
	assert.deepEqual((await logs('&action=update')).map((row) => row.action), ['update']);
	assert.equal((await logs(`&entity_id=${sharedRecord}`)).length, 1);
	await fails('GET', '/audit-logs?from=yesterday', undefined, 400, /date/i);
	await fails('GET', '/audit-logs?entity_id=nope', undefined, 400, /ID/);
});

test('only users with the permission may read it', async () => {
	const other = await createUser('audit-none', ['menu.dashboard.view']);
	assert.equal((await call('GET', '/audit-logs', undefined, other)).status, 403);
	assert.equal((await call('GET', '/audit-logs/entities', undefined, other)).status, 403);
});

test('the kinds of record with a log are listed for the filter', async () => {
	const response = await call('GET', '/audit-logs/entities', undefined, north.user, north.headers);
	assert.ok((response.data as string[]).includes('widget'));
});
