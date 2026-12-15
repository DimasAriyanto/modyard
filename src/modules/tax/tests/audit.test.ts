import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { ok } from '../../../../tests/helpers';

test('a tax rate change is logged with the old and the new rate', async () => {
	const tax = await ok('POST', '/taxes', { name: 'Logged tax', rate: 10 });
	await ok('PUT', `/taxes/${tax.id}`, { rate: 12 });
	await ok('DELETE', `/taxes/${tax.id}`);

	const log = await db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, 'tax'), eq(AuditLogsTable.entity_id, tax.id))).orderBy(asc(AuditLogsTable.id));
	assert.deepEqual(log.map((row) => row.action), ['create', 'update', 'delete']);
	assert.deepEqual(log[1].changes, { rate: { from: 10, to: 12 } });
});
