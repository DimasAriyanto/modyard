import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { ok } from '../../../../tests/helpers';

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
