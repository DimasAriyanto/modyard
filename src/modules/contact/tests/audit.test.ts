import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { ok } from '../../../../tests/helpers';

const logOf = (entity: string, id: string) =>
	db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, entity), eq(AuditLogsTable.entity_id, id))).orderBy(asc(AuditLogsTable.id));

test('a contact leaves a history: created, changed, deleted', async () => {
	const contact = await ok('POST', '/contacts', { name: 'Logged', email: 'logged@example.test' });
	await ok('PUT', `/contacts/${contact.id}`, { name: 'Logged Renamed', is_supplier: true });
	await ok('PUT', `/contacts/${contact.id}`, { name: 'Logged Renamed' }); // nothing changed
	await ok('DELETE', `/contacts/${contact.id}`);

	const log = await logOf('contact', contact.id);
	assert.deepEqual(log.map((row) => row.action), ['create', 'update', 'delete']);
	assert.deepEqual(log[1].changes, { name: { from: 'Logged', to: 'Logged Renamed' }, is_supplier: { from: false, to: true } });
	assert.equal((log[2].changes as { email: string }).email, 'logged@example.test');
});
