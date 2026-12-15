import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

test('create, search, update and delete', async () => {
	const created = await ok('POST', '/uoms', { name: ' Alpha ', description: '' });
	assert.deepEqual([created.name, created.description, created.base_id, created.factor, created.is_active], ['Alpha', null, null, null, true]);
	await fails('POST', '/uoms', { name: '' }, 400, /required/i);
	await fails('POST', '/uoms', { name: 'alpha'.replace('a', 'A') }, 400, /already/i);

	assert.equal((await ok('GET', '/uoms?search=alph')).length, 1);
	assert.equal((await ok('PUT', `/uoms/${created.id}`, { is_active: false })).is_active, false);

	await ok('DELETE', `/uoms/${created.id}`);
	assert.equal((await call('GET', `/uoms/${created.id}`)).status, 404);
});

test('a unit can be a multiple of a base unit, and the rules keep conversions simple', async () => {
	const piece = await ok('POST', '/uoms', { name: 'Pc' });
	const dozen = await ok('POST', '/uoms', { name: 'Dz', base_id: piece.id, factor: 12 });
	assert.deepEqual([dozen.base_id, dozen.base_name, dozen.factor], [piece.id, 'Pc', 12]);

	await fails('POST', '/uoms', { name: 'NoFactor', base_id: piece.id }, 400, /how many/i);
	await fails('POST', '/uoms', { name: 'NoBase', factor: 3 }, 400, /base unit/i);
	await fails('POST', '/uoms', { name: 'Zero', base_id: piece.id, factor: 0 }, 400, /more than zero/i);
	// No chains: a gross cannot be a multiple of a dozen
	await fails('POST', '/uoms', { name: 'Gross', base_id: dozen.id, factor: 12 }, 400, /itself a multiple/i);
	// Not of itself, and a base that others depend on stays a base
	await fails('PUT', `/uoms/${piece.id}`, { base_id: piece.id, factor: 1 }, 400, /itself/i);
	const box = await ok('POST', '/uoms', { name: 'Bx' });
	await fails('PUT', `/uoms/${piece.id}`, { base_id: box.id, factor: 2 }, 400, /stay a base/i);
	await fails('DELETE', `/uoms/${piece.id}`, undefined, 400, /multiples/i);

	// Turning a multiple back into a base unit clears both halves
	const back = await ok('PUT', `/uoms/${dozen.id}`, { base_id: null, factor: null });
	assert.deepEqual([back.base_id, back.factor], [null, null]);
});

test('permissions', async () => {
	const viewer = await createUser('uom-viewer', ['menu.uom.view']);
	assert.equal((await call('GET', '/uoms', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/uoms', { name: 'X' }, viewer)).status, 403);
});
