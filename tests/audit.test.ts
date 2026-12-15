import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clean, diff, MAX_TEXT } from '@/server/audit';

test('only the fields that changed are logged, and bookkeeping is left out', () => {
	const before = { name: 'A', price: 10, notes: null, updated_at: '1', updated_by: 'x' };
	const after = { name: 'B', price: 10, notes: 'hi', updated_at: '2', updated_by: 'y' };

	assert.deepEqual(diff(before, after), { name: { from: 'A', to: 'B' }, notes: { from: null, to: 'hi' } });
});

test('nothing changed, nothing logged', () => {
	assert.deepEqual(diff({ a: 1, list: [{ x: 1 }], updated_at: '1' }, { a: 1, list: [{ x: 1 }], updated_at: '2' }), {});
});

test('passwords and tokens are never logged, whatever they are called', () => {
	const record = { name: 'A', password: 'p', token_device: 't', refresh_token: 'r', client_secret: 's', otp_code: '1' };

	assert.deepEqual(clean(record), { name: 'A' });
	assert.deepEqual(diff({ password: 'old' }, { password: 'new' }), {});
});

test('long text is cut and a new record keeps only the fields asked for', () => {
	const kept = clean({ notes: 'x'.repeat(MAX_TEXT + 100), name: 'A', extra: 1 }, ['notes', 'name']);

	assert.equal((kept.notes as string).length, MAX_TEXT + 1);
	assert.ok((kept.notes as string).endsWith('…'));
	assert.deepEqual(Object.keys(kept), ['notes', 'name']);
});
