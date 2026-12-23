import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verificationOf } from '@/libs/site-verification';
import { call, fails, ok } from './helpers';

test('each code becomes the meta tag its service looks for, and nothing is added without a code', () => {
	assert.equal(verificationOf({}), undefined);
	assert.equal(verificationOf({ google_site_verification: '', bing_site_verification: null }), undefined);

	assert.deepEqual(verificationOf({ google_site_verification: 'g-code' }), { google: 'g-code' });
	assert.deepEqual(verificationOf({ yandex_site_verification: 'y-code' }), { yandex: 'y-code' });
	assert.deepEqual(verificationOf({ bing_site_verification: 'b-code', pinterest_site_verification: 'p-code' }), { other: { 'msvalidate.01': 'b-code', 'p:domain_verify': 'p-code' } });
	assert.deepEqual(
		verificationOf({ google_site_verification: 'g', yandex_site_verification: 'y', bing_site_verification: 'b', pinterest_site_verification: 'p' }),
		{ google: 'g', yandex: 'y', other: { 'msvalidate.01': 'b', 'p:domain_verify': 'p' } },
	);
});

test('the verification codes are kept with the settings, cleared when emptied, and refuse anything that could break out of a tag', async () => {
	const saved = await ok('PUT', '/settings', { bing_site_verification: 'ABC123_-.=', yandex_site_verification: 'yandex123', pinterest_site_verification: 'pin456' });
	assert.deepEqual([saved.bing_site_verification, saved.yandex_site_verification, saved.pinterest_site_verification], ['ABC123_-.=', 'yandex123', 'pin456']);
	assert.equal((await ok('GET', '/settings')).bing_site_verification, 'ABC123_-.=');

	for (const bad of ['"><script>alert(1)</script>', '<meta name="x">', 'has space', 'a'.repeat(201)]) {
		await fails('PUT', '/settings', { bing_site_verification: bad }, 400, /./);
	}
	assert.equal((await ok('GET', '/settings')).bing_site_verification, 'ABC123_-.=');

	const cleared = await ok('PUT', '/settings', { bing_site_verification: '', yandex_site_verification: '', pinterest_site_verification: '' });
	assert.deepEqual([cleared.bing_site_verification, cleared.yandex_site_verification, cleared.pinterest_site_verification], ['', '', '']);
	assert.equal((await call('GET', '/settings')).status, 200);
});
