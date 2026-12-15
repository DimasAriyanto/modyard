import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

test('create, search, update and delete', async () => {
	const created = await ok('POST', '/companies', { code: ' alpha ', name: ' Alpha ', address: '' });
	assert.deepEqual([created.code, created.name, created.address, created.is_active], ['ALPHA', 'Alpha', null, true]);
	await fails('POST', '/companies', { code: 'X', name: '' }, 400, /required/i);
	await fails('POST', '/companies', { code: 'ALPHA', name: 'Again' }, 400, /already/i);

	assert.equal((await ok('GET', '/companies?search=alph')).length, 1);
	assert.equal((await ok('PUT', `/companies/${created.id}`, { is_active: false })).is_active, false);

	await ok('DELETE', `/companies/${created.id}`);
	assert.equal((await call('GET', `/companies/${created.id}`)).status, 404);
});

test('a branch takes currency, tax number and tax status from its parent until it has its own', async () => {
	const head = await ok('POST', '/companies', { code: 'HEAD', name: 'Head', currency: 'usd', tax_id: '01.111', is_taxable: true });
	assert.equal(head.currency, 'USD');

	const branch = await ok('POST', '/companies', { code: 'HEAD-1', name: 'Branch', parent_id: head.id });
	assert.equal(branch.parent_name, 'Head');
	assert.equal(branch.currency, null);
	assert.deepEqual(branch.effective, { currency: 'USD', timezone: 'Asia/Jakarta', tax_id: '01.111', is_taxable: true });

	const own = await ok('PUT', `/companies/${branch.id}`, { currency: 'IDR', is_taxable: false });
	assert.deepEqual([own.effective.currency, own.effective.is_taxable, own.effective.tax_id], ['IDR', false, '01.111']);

	// Empty again: back to the parent's
	assert.equal((await ok('PUT', `/companies/${branch.id}`, { currency: '' })).effective.currency, 'USD');
});

test('a company cannot sit under itself or its own branch, and keeps its branches when deleted', async () => {
	const head = await ok('POST', '/companies', { code: 'TREE', name: 'Tree' });
	const branch = await ok('POST', '/companies', { code: 'TREE-1', name: 'Tree 1', parent_id: head.id });
	const leaf = await ok('POST', '/companies', { code: 'TREE-1A', name: 'Tree 1A', parent_id: branch.id });

	await fails('PUT', `/companies/${head.id}`, { parent_id: head.id }, 400, /under itself/i);
	await fails('PUT', `/companies/${head.id}`, { parent_id: leaf.id }, 400, /under itself/i);
	await fails('POST', '/companies', { code: 'LOST', name: 'Lost', parent_id: '00000000-0000-4000-8000-000000000000' }, 404, /parent/i);
	await fails('DELETE', `/companies/${head.id}`, undefined, 400, /branches/i);

	assert.equal((await ok('PUT', `/companies/${leaf.id}`, { parent_id: head.id })).parent_name, 'Tree');
});

test('users are given access per company, with one default each', async () => {
	const user = await createUser('company-user', ['menu.dashboard.view']);
	const [first, second] = [await ok('POST', '/companies', { code: 'ACC-1', name: 'Access 1' }), await ok('POST', '/companies', { code: 'ACC-2', name: 'Access 2' })];
	const userId = user.id;

	const mineOf = async () => (await call('GET', '/companies/mine', undefined, user)).data as { company: { code: string }; is_default: boolean }[];
	assert.deepEqual(await mineOf(), []);

	await ok('PUT', `/companies/${first.id}/users`, { users: [{ user_id: userId, is_default: true }] });
	await ok('PUT', `/companies/${second.id}/users`, { users: [{ user_id: userId, is_default: true }] });

	assert.deepEqual((await mineOf()).map((entry) => [entry.company.code, entry.is_default]), [['ACC-2', true], ['ACC-1', false]]);

	// Removing a company's users takes the access away; an unknown user is refused
	await ok('PUT', `/companies/${second.id}/users`, { users: [] });
	assert.equal((await mineOf()).length, 1);
	await fails('PUT', `/companies/${first.id}/users`, { users: [{ user_id: '00000000-0000-4000-8000-000000000000' }] }, 400, /do not exist/i);
});

test('permissions', async () => {
	const viewer = await createUser('company-viewer', ['menu.company.view']);
	assert.equal((await call('GET', '/companies', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/companies', { code: 'X', name: 'X' }, viewer)).status, 403);
	assert.equal((await call('PUT', '/companies/00000000-0000-4000-8000-000000000000/users', { users: [] }, viewer)).status, 403);
});
