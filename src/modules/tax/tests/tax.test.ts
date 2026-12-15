import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

test('create, search, update and delete', async () => {
	const created = await ok('POST', '/taxes', { name: ' Alpha ', rate: 7.5, description: '' });
	assert.deepEqual([created.name, created.rate, created.description, created.is_active, created.is_default, created.company_id], ['Alpha', 7.5, null, true, false, null]);
	await fails('POST', '/taxes', { name: '', rate: 1 }, 400, /required/i);
	await fails('POST', '/taxes', { name: 'Too high', rate: 101 }, 400, /exceed/i);
	await fails('POST', '/taxes', { name: 'Negative', rate: -1 }, 400, /negative/i);

	assert.equal((await ok('GET', '/taxes?search=alph')).length, 1);
	assert.equal((await ok('PUT', `/taxes/${created.id}`, { is_active: false })).is_active, false);

	await ok('DELETE', `/taxes/${created.id}`);
	assert.equal((await call('GET', `/taxes/${created.id}`)).status, 404);
});

test('a new default replaces the old one, within the same company only', async () => {
	const [a, b] = [await ok('POST', '/companies', { code: 'TX-A', name: 'A' }), await ok('POST', '/companies', { code: 'TX-B', name: 'B' })];
	const first = await ok('POST', '/taxes', { name: 'A first', rate: 5, is_default: true, company_id: a.id });
	const other = await ok('POST', '/taxes', { name: 'B only', rate: 5, is_default: true, company_id: b.id });
	const second = await ok('POST', '/taxes', { name: 'A second', rate: 6, is_default: true, company_id: a.id });

	// A tax is only visible from the company it belongs to
	const inCompany = async (companyId: string, id: string) => (await call('GET', `/taxes/${id}`, undefined, undefined, { 'x-company': companyId })).data;
	assert.equal((await inCompany(a.id, first.id)).is_default, false);
	assert.equal((await inCompany(a.id, second.id)).is_default, true);
	assert.equal((await inCompany(b.id, other.id)).is_default, true);
});

test('a tax of an unknown company is refused', async () => {
	await fails('POST', '/taxes', { name: 'Nobody', rate: 1, company_id: '00000000-0000-4000-8000-000000000000' }, 404, /Company/);
});

test('permissions', async () => {
	const viewer = await createUser('tax-viewer', ['menu.tax.view']);
	assert.equal((await call('GET', '/taxes', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/taxes', { name: 'X', rate: 1 }, viewer)).status, 403);
});
