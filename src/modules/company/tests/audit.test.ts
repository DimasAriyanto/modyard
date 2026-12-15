import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { createUser, ok } from '../../../../tests/helpers';

const logOf = (id: string) =>
	db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, 'company'), eq(AuditLogsTable.entity_id, id))).orderBy(asc(AuditLogsTable.id));

test('a company is logged under itself, including who may work in it', async () => {
	const company = await ok('POST', '/companies', { code: 'AUD', name: 'Audited' });
	await ok('PUT', `/companies/${company.id}`, { name: 'Audited Renamed', tax_id: '01.111' });
	const user = await createUser('audit-member', ['menu.dashboard.view']);
	await ok('PUT', `/companies/${company.id}/users`, { users: [{ user_id: user.id }] });
	await ok('PUT', `/companies/${company.id}/users`, { users: [{ user_id: user.id }] }); // the same again
	await ok('PUT', `/companies/${company.id}/users`, { users: [] });

	const log = await logOf(company.id);
	assert.deepEqual(log.map((row) => row.action), ['create', 'update', 'access', 'access']);
	assert.ok(log.every((row) => row.company_id === company.id));
	assert.deepEqual(log[1].changes, { name: { from: 'Audited', to: 'Audited Renamed' }, tax_id: { from: null, to: '01.111' } });

	const joined = log[2].changes as { users: { from: unknown[]; to: { user_id: string }[] } };
	assert.deepEqual([joined.users.from.length, joined.users.to.map((entry) => entry.user_id)], [0, [user.id]]);
});
