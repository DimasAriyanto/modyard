import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { ok } from '../../../../tests/helpers';

test('a product price change is logged with the old and the new price', async () => {
	const product = await ok('POST', '/products', { type: 'service', name: 'Logged service', price: 1000 });
	await ok('PUT', `/products/${product.id}`, { price: 1500 });
	await ok('DELETE', `/products/${product.id}`);

	const log = await db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, 'product'), eq(AuditLogsTable.entity_id, product.id))).orderBy(asc(AuditLogsTable.id));
	assert.deepEqual(log.map((row) => row.action), ['create', 'update', 'delete']);
	assert.deepEqual(log[1].changes, { price: { from: 1000, to: 1500 } });
});
