import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { call, daysFromToday, ok } from '../../../../tests/helpers';

const logOf = (entity: string, id: string) =>
	db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, entity), eq(AuditLogsTable.entity_id, id))).orderBy(asc(AuditLogsTable.id));

let customerId: string;
before(async () => {
	customerId = (await ok('POST', '/contacts', { name: 'Audited' })).id;
});

const draft = (overrides: object = {}) => ({
	customer_id: customerId,
	issue_date: daysFromToday(0),
	discount: 0,
	tax_rate: 0,
	items: [{ name: 'Service', quantity: 1, unit_price: 1000 }],
	...overrides,
});

test('an invoice leaves a history: created, changed, issued', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	await ok('PUT', `/invoices/${invoice.id}`, draft({ discount: 100, notes: 'Thanks', items: [{ name: 'Service', quantity: 2, unit_price: 1000 }] }));
	await ok('POST', `/invoices/${invoice.id}/actions`, { action: 'issue' });

	const log = await logOf('invoice', invoice.id);
	assert.deepEqual(log.map((row) => row.action), ['create', 'update', 'issued']);
	assert.equal(log.every((row) => row.company_id === invoice.company_id), true);
	assert.ok(log.every((row) => row.actor_id), 'the signed-in user is recorded');

	const changed = log[1].changes as Record<string, { from: unknown; to: unknown }>;
	assert.deepEqual(Object.keys(changed).sort(), ['discount', 'items', 'notes', 'subtotal', 'total']);
	assert.deepEqual(changed.discount, { from: 0, to: 100 });

	const issued = log[2].changes as Record<string, { from: unknown; to: unknown }>;
	assert.deepEqual(issued.status, { from: 'draft', to: 'issued' });
	assert.equal(typeof issued.number.to, 'string');
});

test('saving an invoice without changing anything logs nothing', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	await ok('PUT', `/invoices/${invoice.id}`, draft());

	assert.deepEqual((await logOf('invoice', invoice.id)).map((row) => row.action), ['create']);
});

test('deleting a draft is logged with what it was', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	await ok('DELETE', `/invoices/${invoice.id}`);

	const log = await logOf('invoice', invoice.id);
	assert.deepEqual(log.map((row) => row.action), ['create', 'delete']);
	assert.equal((log[1].changes as { customer_name: string }).customer_name, 'Audited');
});

test('a change that is refused leaves no log', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	await ok('POST', `/invoices/${invoice.id}/actions`, { action: 'issue' });
	assert.equal((await call('PUT', `/invoices/${invoice.id}`, draft({ notes: 'late' }))).status, 400);

	assert.deepEqual((await logOf('invoice', invoice.id)).map((row) => row.action), ['create', 'issued']);
});
