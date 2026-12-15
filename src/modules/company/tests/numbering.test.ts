import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatProblem, periodOf, renderNumber } from '../numbering';
import { call, ok } from '../../../../tests/helpers';

test('a format becomes a number', () => {
	const date = '2026-03-09';
	assert.equal(renderNumber('INV-{YYYY}-{0000}', { code: 'HQ', date, counter: 42 }), 'INV-2026-0042');
	assert.equal(renderNumber('{KODE}/INV/{YY}{MM}/{000}', { code: 'BDG', date, counter: 7 }), 'BDG/INV/2603/007');
	assert.equal(renderNumber('{0}', { code: 'HQ', date, counter: 12345 }), '12345');
});

test('the counter starts again each month, year, or never, as the format says', () => {
	assert.equal(periodOf('{KODE}/{YY}{MM}/{000}', '2026-03-09'), '2026-03');
	assert.equal(periodOf('INV-{YYYY}-{0000}', '2026-03-09'), '2026');
	assert.equal(periodOf('INV-{0000}', '2026-03-09'), 'all');
});

test('formats without a counter, with two, or with unknown tokens are refused', () => {
	assert.equal(formatProblem('INV-{YYYY}-{0000}'), null);
	assert.match(formatProblem('INV-{YYYY}')!, /counter/);
	assert.match(formatProblem('{000}-{000}')!, /one counter/);
	assert.match(formatProblem('{FOO}-{000}')!, /Unknown/);
});

test('a company saves its formats, and invalid ones are rejected', async () => {
	const company = await ok('POST', '/companies', { code: 'NUMF', name: 'Formats', number_formats: { invoice: '{KODE}/INV/{YY}{MM}/{000}', payment: '' } });
	assert.deepEqual(company.number_formats, { invoice: '{KODE}/INV/{YY}{MM}/{000}' });

	assert.equal((await call('PUT', `/companies/${company.id}`, { number_formats: { invoice: 'INV-{YYYY}' } })).status, 400);
	assert.equal((await call('PUT', `/companies/${company.id}`, { number_formats: { memo: 'M-{000}' } })).status, 400);
	assert.equal((await ok('PUT', `/companies/${company.id}`, { number_formats: {} })).number_formats, null);
});
