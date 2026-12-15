import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { ok } from '../../../../tests/helpers';

test('changes to a unit are logged', async () => {
	const unit = await ok('POST', '/uoms', { name: 'Logged unit' });
	await ok('PUT', `/uoms/${unit.id}`, { name: 'Renamed unit' });
	await ok('DELETE', `/uoms/${unit.id}`);

	const log = await db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, 'uom'), eq(AuditLogsTable.entity_id, unit.id))).orderBy(asc(AuditLogsTable.id));
	assert.deepEqual(log.map((row) => row.action), ['create', 'update', 'delete']);
	assert.deepEqual(log[1].changes, { name: { from: 'Logged unit', to: 'Renamed unit' } });
});
