import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { stockPhotoService } from '@/server/services/stock-photo.service';
import { call, createUser, fails, ok } from './helpers';

/** What Unsplash sends for one photo, trimmed to what is read */
const photo = (id: string) => ({
	id,
	alt_description: 'a quiet lake',
	description: null,
	width: 4000,
	height: 3000,
	urls: { regular: `https://images.unsplash.com/${id}?ixid=abc&w=1080`, small: `https://images.unsplash.com/${id}?w=400` },
	links: { html: `https://unsplash.com/photos/${id}` },
	user: { name: 'Ada Lake', links: { html: 'https://unsplash.com/@ada' } },
});

const realFetch = globalThis.fetch;
let asked: { url: string; auth: string | null }[] = [];

const answerWith = (status: number, body: unknown, headers: Record<string, string> = {}) => {
	globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
		asked.push({ url: String(input), auth: new Headers(init?.headers).get('Authorization') });

		return new Response(JSON.stringify(body), { status, headers });
	}) as typeof fetch;
};

beforeEach(() => {
	asked = [];
	stockPhotoService.reset();
	process.env.UNSPLASH_ACCESS_KEY = 'test-key';
});

afterEach(() => {
	globalThis.fetch = realFetch;
	delete process.env.UNSPLASH_ACCESS_KEY;
});

test('without a key the search is off and says so', async () => {
	delete process.env.UNSPLASH_ACCESS_KEY;
	assert.equal((await ok('GET', '/media/stock/status')).enabled, false);
	await fails('GET', '/media/stock/search?query=lake', undefined, 400, /not set up/i);
	assert.equal(asked.length, 0);
});

test('a search is sent to Unsplash with the key and comes back in the shape the screen uses', async () => {
	answerWith(200, { total: 40, total_pages: 2, results: [photo('abc123')] });
	assert.equal((await ok('GET', '/media/stock/status')).enabled, true);

	const found = await ok('GET', '/media/stock/search?query=lake%20view&page=2');
	assert.equal(asked.length, 1);
	assert.ok(asked[0].url.startsWith('https://api.unsplash.com/search/photos?') && asked[0].url.includes('query=lake+view') && asked[0].url.includes('page=2'));
	assert.equal(asked[0].auth, 'Client-ID test-key');
	assert.equal(found.total_pages, 2);
	assert.deepEqual(found.photos[0], {
		id: 'abc123',
		description: 'a quiet lake',
		width: 4000,
		height: 3000,
		thumb: 'https://images.unsplash.com/abc123?w=400',
		url: 'https://images.unsplash.com/abc123?ixid=abc&w=1080',
		author_name: 'Ada Lake',
		author_url: 'https://unsplash.com/@ada?utm_source=modyard&utm_medium=referral',
		page_url: 'https://unsplash.com/photos/abc123?utm_source=modyard&utm_medium=referral',
	});
});

test('the same search is answered from memory for a few minutes', async () => {
	answerWith(200, { total: 1, total_pages: 1, results: [photo('abc123')] });
	await ok('GET', '/media/stock/search?query=Lake');
	await ok('GET', '/media/stock/search?query=lake');
	assert.equal(asked.length, 1);
});

test('a bad search is turned away before it reaches Unsplash', async () => {
	answerWith(200, { total: 0, total_pages: 0, results: [] });
	await fails('GET', '/media/stock/search?query=', undefined, 400, /look for/i);
	await fails('GET', `/media/stock/search?query=${'a'.repeat(101)}`, undefined, 400, /.*/);
	await fails('GET', '/media/stock/search?query=lake&page=0', undefined, 400, /.*/);
	assert.equal(asked.length, 0);
});

test('when Unsplash has no allowance left, the person is told to wait', async () => {
	answerWith(403, 'Rate Limit Exceeded', { 'X-Ratelimit-Remaining': '0' });
	await fails('GET', '/media/stock/search?query=lake', undefined, 429, /limit/i);
	answerWith(500, {});
	await fails('GET', '/media/stock/search?query=forest', undefined, 500, /could not be reached/i);
});

test('one person cannot search without end', async () => {
	answerWith(200, { total: 0, total_pages: 0, results: [] });
	for (let i = 0; i < 20; i++) await ok('GET', `/media/stock/search?query=word${i}`);
	await fails('GET', '/media/stock/search?query=one-more', undefined, 429, /too many/i);
});

test('using a photo tells Unsplash once, by a fixed address built from the id only', async () => {
	answerWith(200, { url: 'https://images.unsplash.com/x' });
	await ok('POST', '/media/stock/use', { id: 'abc123' });
	assert.equal(asked.length, 1);
	assert.equal(asked[0].url, 'https://api.unsplash.com/photos/abc123/download');

	await fails('POST', '/media/stock/use', { id: '../../me' }, 400, /not a photo id/i);
	assert.equal(asked.length, 1);
});

test('only people who may open the library can search', async () => {
	const nobody = await createUser('stock-nobody', ['menu.tax.view']);
	assert.equal((await call('GET', '/media/stock/status', undefined, nobody)).status, 403);
	assert.equal((await call('GET', '/media/stock/search?query=lake', undefined, nobody)).status, 403);
	assert.equal((await call('POST', '/media/stock/use', { id: 'abc123' }, nobody)).status, 403);
});
