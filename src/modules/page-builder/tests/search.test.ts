import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { call, ok } from '../../../../tests/helpers';

const section = (...elements: unknown[]) => ({
	id: `s-${Math.random()}`,
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [{ id: `c-${Math.random()}`, width: { desktop: 12, tablet: 12, mobile: 12 }, elements }],
});
const element = (type: string, content: object) => ({ id: `e-${Math.random()}`, type, settings: { align: 'left' }, content });

async function publishedPage(title: string, html: string, extra: object = {}) {
	const page = await ok('POST', '/pages', { title, locale: 'id', is_home: false, ...extra });
	const saved = await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(element('text', { html }))] } });
	await ok('POST', `/pages/${saved.id}/publish`);

	return saved;
}

test('publishing keeps the words of the page with the version, and a later draft change does not touch them', async () => {
	const { db } = await import('@/server/databases/client');
	const { PageVersionsTable } = await import('../server/schema');
	const page = await publishedPage('Warranty terms', '<p>Two <strong>years</strong> of repair &amp; care</p>');

	const [version] = await db.select({ search_text: PageVersionsTable.search_text }).from(PageVersionsTable).where(eq(PageVersionsTable.page_id, page.id));
	assert.equal(version.search_text, 'Warranty terms Two years of repair & care');

	// The draft moves on; what visitors search stays what they read until the next publish
	await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(element('text', { html: '<p>Changed</p>' }))] } });
	const [after] = await db.select({ search_text: PageVersionsTable.search_text }).from(PageVersionsTable).where(eq(PageVersionsTable.page_id, page.id));
	assert.equal(after.search_text, version.search_text);
});

test('the data upgrade fills the words of versions published before the search, and a second run changes nothing', async () => {
	const { db } = await import('@/server/databases/client');
	const { PagesTable, PageVersionsTable } = await import('../server/schema');
	const { default: upgrade } = await import('../upgrades/9');
	const document = { sections: [section(element('heading', { text: 'Opening hours', level: 2 }))] } as never;
	const [page] = await db.insert(PagesTable).values({ locale: 'id', title: 'Visit us', slug: 'visit-us-old', document, status: 'published' }).returning();
	await db.insert(PageVersionsTable).values({ page_id: page.id, version: 1, title: 'Visit us', document });
	const read = async () => (await db.select({ search_text: PageVersionsTable.search_text }).from(PageVersionsTable).where(eq(PageVersionsTable.page_id, page.id)))[0].search_text;

	assert.equal(await read(), '');
	await db.transaction((tx) => upgrade(tx));
	assert.equal(await read(), 'Visit us Opening hours');
	await db.transaction((tx) => upgrade(tx));
	assert.equal(await read(), 'Visit us Opening hours');
});

const search = async (q: string, locale = 'id', extra = '') => (await call('GET', `/pages/public/search?q=${encodeURIComponent(q)}&locale=${locale}${extra}`)).data as { results: { title: string; kind: string; path: string; snippet: string }[]; total: number; pages: number };

test('visitors find published pages and posts by the words inside them, in their own language, and nothing else', async () => {
	const stamp = Math.random().toString(36).slice(2, 8);
	const page = await publishedPage(`Terms ${stamp}`, `<p>The kiwifruit${stamp} guarantee covers repairs</p>`);
	const english = await publishedPage(`Terms en ${stamp}`, `<p>The kiwifruit${stamp} guarantee in English</p>`, { locale: 'en' });
	// A draft that was never published, and a published page whose draft has moved on, are not found by the new words
	const draft = await ok('POST', '/pages', { title: `Draft ${stamp}`, locale: 'id', is_home: false });
	await ok('PUT', `/pages/${draft.id}/document`, { revision: draft.revision, document: { sections: [section(element('text', { html: `<p>kiwifruit${stamp} secret</p>` }))] } });
	await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(element('text', { html: `<p>zucchini${stamp} only in the draft</p>` }))] } });

	const found = await search(`kiwifruit${stamp}`);
	assert.deepEqual(found.results.map((result) => result.title), [`Terms ${stamp}`]);
	assert.equal(found.total, 1);
	assert.ok(found.results[0].path.endsWith(page.slug) && found.results[0].kind === 'page' && found.results[0].snippet.includes(`kiwifruit${stamp}`));
	assert.equal((await search(`zucchini${stamp}`)).total, 0);

	// The beginning of a word is enough, every word must match, and capitals do not matter
	assert.equal((await search(`KIWI`)).results.some((result) => result.title === `Terms ${stamp}`), true);
	assert.equal((await search(`kiwifruit${stamp} guarantee repairs`)).total, 1);
	assert.equal((await search(`kiwifruit${stamp} elephant`)).total, 0);

	// The other language has its own results
	const inEnglish = await search(`kiwifruit${stamp}`, 'en');
	assert.deepEqual(inEnglish.results.map((result) => result.title), [`Terms en ${stamp}`]);
	assert.ok(inEnglish.results[0].path.startsWith('/en/'));
	assert.equal(english.locale, 'en');
});

test('a search with odd characters, nothing, or a huge page size is answered safely', async () => {
	for (const q of ['', '   ', `"'; drop table pages; --`, '!!!', '& | ! ( ) : *', 'a'.repeat(500), '<script>alert(1)</script>']) {
		const result = await search(q);
		assert.ok(Array.isArray(result.results), q);
	}
	assert.equal((await search('')).total, 0);
	const sized = await search('terms', 'id', '&per_page=100000&page=-4');
	assert.ok(sized.results.length <= 20);
});

test('a page can hold one search box, and not together with a post list', async () => {
	const page = await ok('POST', '/pages', { title: `Find ${Math.random()}`, locale: 'id', is_home: false });
	const block = (type: string, extra: object) => ({ id: `s-${Math.random()}`, settings: { background: 'none', padding: 'md', width: 'contained' }, columns: [], block: { type, heading: '', ...extra } });
	const body = (...sections: unknown[]) => ({ revision: page.revision, document: { sections } });
	const one = await call('PUT', `/pages/${page.id}/document`, body(block('search', { perPage: 10, placeholder: 'Find it' })));
	assert.equal(one.status, 200);
	const twice = await call('PUT', `/pages/${page.id}/document`, { ...body(block('search', { perPage: 10 }), block('search', { perPage: 10 })), revision: one.data.revision });
	assert.equal(twice.status, 400);
	const mixed = await call('PUT', `/pages/${page.id}/document`, { ...body(block('search', { perPage: 10 }), block('post-list', { perPage: 9, columns: 3 })), revision: one.data.revision });
	assert.equal(mixed.status, 400);
	assert.equal((await call('PUT', `/pages/${page.id}/document`, { ...body(block('search', { perPage: 2 })), revision: one.data.revision })).status, 400);
});

test('a published post is found at its own address, and a post that is not published yet is not', async () => {
	const stamp = Math.random().toString(36).slice(2, 8);
	const category = await ok('POST', '/post-categories', { name: `Search ${stamp}`, locale: 'id', is_active: true });
	const make = async (title: string, extra: object = {}) => {
		const created = await ok('POST', '/posts', { title, category_id: category.id, locale: 'id', seo_description: `About ${title}`, ...extra });
		await ok('PUT', `/posts/${created.id}/document`, { revision: created.revision, document: { sections: [section(element('text', { html: `<p>Pomelo${stamp} harvest notes</p>` }))] } });
		await ok('POST', `/posts/${created.id}/publish`);

		return created;
	};
	const live = await make(`Harvest ${stamp}`);
	await make(`Later ${stamp}`, { published_at: '2999-01-01T00:00:00.000Z' });

	const found = await search(`pomelo${stamp}`);
	assert.deepEqual(found.results.map((result) => [result.title, result.kind, result.path]), [[`Harvest ${stamp}`, 'post', `/posts/${live.slug}`]]);
});

test('the admin list finds a page by the words in its published version, and not by words that are only in a draft', async () => {
	const page = await publishedPage('Quarterly bulletin', '<p>Our zeppelin fleet grew</p>');
	await ok('POST', '/pages', { title: 'Unrelated note', locale: 'id', is_home: false });
	const titles = async (q: string) => ((await ok('GET', `/pages?limit=50&search=${encodeURIComponent(q)}`)) as { title: string }[]).map((item) => item.title);

	assert.deepEqual(await titles('zeppelin'), ['Quarterly bulletin']);
	assert.deepEqual(await titles('zepp fleet'), ['Quarterly bulletin']);
	// The title still matches, even for a page nobody has published
	assert.deepEqual(await titles('Unrelated'), ['Unrelated note']);
	assert.deepEqual(await titles('nothing-like-this'), []);

	await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(element('text', { html: '<p>Only draft word: blimpwords</p>' }))] } });
	assert.deepEqual(await titles('blimpwords'), []);
	assert.deepEqual(await titles('zeppelin'), ['Quarterly bulletin']);
});
