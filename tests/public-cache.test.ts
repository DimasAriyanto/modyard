import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hono } from 'hono';
import { expirePublicContent } from '@/libs/public-cache';
import { expirePublicContentOnChange } from '@/server/http/middlewares/expire-public-content';
import { call, ok } from './helpers';

/** A small app that behaves like the real one: some requests are signed in, some are not */
function appWith(signedIn: boolean, expire: () => void) {
	return new Hono()
		.use(async (c, next) => {
			if (signedIn) c.set('user' as never, { auid: 'someone' } as never);
			await next();
		})
		.use(expirePublicContentOnChange(expire))
		.get('/page', (c) => c.json({ ok: true }))
		.post('/page', (c) => c.json({ ok: true }))
		.delete('/missing', (c) => c.json({ ok: false }, 404));
}

test('a change by a signed-in user expires the public content', async () => {
	let expired = 0;
	const app = appWith(true, () => expired++);

	await app.request('/page');
	assert.equal(expired, 0, 'reading changes nothing');

	await app.request('/page', { method: 'POST' });
	assert.equal(expired, 1);

	await app.request('/missing', { method: 'DELETE' });
	assert.equal(expired, 1, 'a change that failed changed nothing');
});

test('a request from a visitor leaves the public content alone', async () => {
	let expired = 0;
	await appWith(false, () => expired++).request('/page', { method: 'POST' });
	assert.equal(expired, 0);
});

test('expiring outside the web server does nothing instead of failing', () => {
	assert.doesNotThrow(() => expirePublicContent());
});

test('the real API runs the middleware without breaking writes', async () => {
	const page = await ok('POST', '/pages', { title: 'Cache check', locale: 'en', is_home: false });
	const saved = await call('PUT', `/pages/${page.id}`, { title: 'Cache check again' });
	assert.ok(saved.status < 300, saved.text);
});
