import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { eq, sql } from 'drizzle-orm';
import { addressesIn } from '@/modules/page-builder/server/media-usage';
import type { TPageDocument } from '@/modules/page-builder/contracts';
import { db } from '@/server/databases/client';
import { fails, ok } from '../../../../tests/helpers';
import { MediaAssetsTable, MediaUsageTable } from '@/server/databases/schemas';
import { PageMediaUsageTable, PagesTable } from '../server/schema';
import upgradeToThree from '../upgrades/3';
import upgradeToFive from '../upgrades/5';
import upgradeToSix from '../upgrades/6';
import upgradeToSeven from '../upgrades/7';
import { rewriteAddresses } from '../address-rewrite';
import { mediaAddress } from '@/contracts/media';
import { DEFAULT_INFORMATION } from '../site-contracts';
import { CollectionsTable, PageVersionsTable } from '../server/schema';
import { AssetUsage, mediaKeys } from '@/features/media';
import { describeUsagePlace, usageEditorPath } from '../usage-places';

const section = (...elements: unknown[]) => ({
	id: `s-${Math.random()}`,
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [{ id: `c-${Math.random()}`, width: { desktop: 12, tablet: 12, mobile: 12 }, elements }],
});
const element = (type: string, content: object) => ({ id: `e-${Math.random()}`, type, settings: { align: 'left' }, content });
const picture = (url: string) => element('image', { url, alt: '', caption: '', link: '' });
const asset = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });
const page = (title: string, extra: object = {}) => ok('POST', '/pages', { title, locale: 'id', is_home: false, ...extra });
const save = (entry: { id: string; revision: number }, ...sections: unknown[]) => ok('PUT', `/pages/${entry.id}/document`, { revision: entry.revision, document: { sections } });
const usage = async (id: string) => (await ok('GET', `/media/${id}/usage`)) as { id: string; title: string; kind: string; href: string; places: string[] }[];

test('the addresses of a document are found wherever they are kept', () => {
	const document = {
		sections: [
			section(picture('/uploads/media/a.jpg'), element('text', { html: '<p>Hi</p><img src="/uploads/media/b.jpg"><a href="/uploads/media/c.pdf">File</a>' }), element('heading', { text: 'Not an address', level: 1 })),
		],
	} as unknown as TPageDocument;
	const found = addressesIn(document, '/uploads/media/cover.jpg');

	assert.deepEqual(
		found.filter((item) => item.url.startsWith('/uploads/media/')).map((item) => item.url),
		['/uploads/media/cover.jpg', '/uploads/media/a.jpg', '/uploads/media/b.jpg', '/uploads/media/c.pdf'],
	);
	assert.equal(found[0].field, 'cover');
	assert.equal(found.find((item) => item.url === '/uploads/media/a.jpg')?.field, 'sections.0.columns.0.elements.0.content.url');
	// Words that are not an address are left alone
	assert.ok(found.every((item) => /^(\/|https?:\/\/)/.test(item.url)));
});

test('a page records the files it uses, and forgets them when they are taken out', async () => {
	const used = await asset('used.jpg');
	const inText = await asset('in-text.jpg');
	const spare = await asset('spare.jpg');

	const entry = await page('Uses files');
	const saved = await save(entry, section(picture(used.url), element('text', { html: `<p>x</p><img src="${inText.url}">` })));

	const [pageUsingUsed] = await usage(used.id);
	assert.equal(pageUsingUsed.id, entry.id);
	assert.deepEqual(pageUsingUsed.places, ['Section 1, column 1, element 1']);
	assert.equal((await usage(inText.id)).length, 1);
	assert.deepEqual(await usage(spare.id), []);

	// Take the picture out and the page no longer counts as using it; the other is kept
	await save({ id: entry.id, revision: saved.revision }, section(picture(inText.url)));
	assert.deepEqual(await usage(used.id), []);
	assert.equal((await usage(inText.id)).length, 1);
});

test('the cover of a post counts as use, and a new cover replaces the old one', async () => {
	const first = await asset('cover-one.jpg');
	const second = await asset('cover-two.jpg');
	const category = await ok('POST', '/post-categories', { name: 'Cover', locale: 'id', is_active: true });
	const entry = await ok('POST', '/posts', { title: 'With cover', category_id: category.id, locale: 'id', seo_description: 'About', cover_url: first.url });

	assert.deepEqual((await usage(first.id))[0].places, ['Cover']);
	await ok('PUT', `/posts/${entry.id}`, { cover_url: second.url });
	assert.deepEqual(await usage(first.id), []);
	assert.deepEqual((await usage(second.id))[0].places, ['Cover']);
});

test('two pages that use one file are both listed, and the file of a deleted page is free again', async () => {
	const shared = await asset('shared.jpg');
	const first = await page('First');
	const second = await page('Second');
	await save(first, section(picture(shared.url)));
	await save(second, section(picture(shared.url), picture(shared.url)));

	const users = await usage(shared.id);
	assert.deepEqual(users.map((item) => item.title).sort(), ['First', 'Second']);
	assert.equal(users.find((item) => item.title === 'Second')?.places.length, 2);

	await ok('DELETE', `/pages/${first.id}`);
	assert.deepEqual((await usage(shared.id)).map((item) => item.title), ['Second']);
	// Nothing ties the rows to the page any more, so deleting the page has to clear them itself
	assert.deepEqual(await db.select().from(MediaUsageTable).where(eq(MediaUsageTable.source_id, first.id)), []);
});

test('an address that is not in the media library is not listed, and an unknown file is not found', async () => {
	const entry = await page('Outside');
	await save(entry, section(picture('https://example.com/outside.jpg')));
	await fails('GET', '/media/00000000-0000-4000-8000-000000000000/usage', undefined, 404, /not found/i);
});

test('a file that a page uses is not deleted unless it is forced, and the page keeps its address', async () => {
	const file = await asset('guarded.jpg');
	const free = await asset('free.jpg');
	const entry = await page('Guarded');
	await save(entry, section(picture(file.url)));

	await fails('DELETE', `/media/${file.id}`, undefined, 400, /used in 1 place.*Guarded/);
	assert.equal((await usage(file.id)).length, 1);

	// A file nobody uses goes at once
	await ok('DELETE', `/media/${free.id}`);

	await ok('DELETE', `/media/${file.id}?force=true`);
	await fails('GET', `/media/${file.id}/usage`, undefined, 404, /not found/i);
	const [saved] = await db.select().from(PagesTable).where(eq(PagesTable.id, entry.id));
	assert.equal((saved.document.sections[0].columns[0].elements[0].content as { url: string }).url, file.url);
});

test('the data upgrade fills the usage of pages saved before it existed, and a second run changes nothing', async () => {
	const [file] = await db.insert(MediaAssetsTable).values({ name: 'old.jpg', url: '/uploads/media/old.jpg', path: 'media/old.jpg', mime_type: 'image/jpeg', size: 10 }).returning();
	const [old] = await db
		.insert(PagesTable)
		.values({ locale: 'id', title: 'Saved before', slug: 'saved-before', cover_url: null, document: { sections: [section(picture(file.url))] } as unknown as TPageDocument })
		.returning();
	const rows = () => db.select().from(MediaUsageTable).where(eq(MediaUsageTable.asset_id, file.id));
	assert.deepEqual(await rows(), []);

	await db.transaction((tx) => upgradeToThree(tx));
	const first = await rows();
	assert.deepEqual(first.map((row) => [row.source_id, row.field]), [[old.id, 'sections.0.columns.0.elements.0.content.url']]);

	await db.transaction((tx) => upgradeToThree(tx));
	assert.deepEqual(await rows(), first);
});

test('the places a file is used in are told in the words of the editor, and link to the page or post', () => {
	assert.equal(describeUsagePlace('cover'), 'Cover');
	assert.equal(describeUsagePlace('sections.0.columns.1.elements.2.content.url'), 'Section 1, column 2, element 3');
	assert.equal(describeUsagePlace('sections.3.columns.0.settings.image'), 'Section 4, column 1');
	assert.equal(describeUsagePlace('sections.1.block.items.0.imageUrl'), 'In the page');
	assert.equal(usageEditorPath({ id: 'p1', type: 'page' }), '/gundala-admin/d/page-builder/p1');
	assert.equal(usageEditorPath({ id: 'p2', type: 'post' }), '/gundala-admin/d/posts/p2');
});

test('the list of where a file is used names each page once, and says so when there is none', () => {
	const draw = (assetId: string, pages: object[] | null) => {
		const client = new QueryClient();
		if (pages) client.setQueryData(mediaKeys.assetUsage(assetId), { success: true, message: '', data: pages });

		return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(AssetUsage, { assetId })) as ReactElement);
	};
	const used = draw('a1', [{ id: 'p1', kind: 'Page', note: 'ID', title: 'About us', href: '/gundala-admin/d/page-builder/p1', places: ['Cover', 'Section 1, column 1, element 2'] }]);

	assert.ok(used.includes('About us') && used.includes('href="/gundala-admin/d/page-builder/p1"') && used.includes('Page, ID'));
	// Two settings of one element read as one place
	assert.ok(used.includes('Cover; Section 1, column 1, element 2') && !used.includes('element 2; '));
	assert.ok(draw('a2', []).includes('Not used anywhere.'));
});

test('the data upgrade copies the usage rows of the older table into the shared one, and a second run changes nothing', async () => {
	const file = await asset('copied.jpg');
	const entry = await page('Copied');
	await db.insert(PageMediaUsageTable).values({ page_id: entry.id, asset_id: file.id, field: 'cover' });
	const rows = () => db.select().from(MediaUsageTable).where(eq(MediaUsageTable.asset_id, file.id));
	assert.deepEqual(await rows(), []);

	await db.transaction((tx) => upgradeToFive(tx));
	assert.deepEqual((await rows()).map((row) => [row.source_type, row.source_id, row.field]), [['page', entry.id, 'cover']]);

	await db.transaction((tx) => upgradeToFive(tx));
	assert.equal((await rows()).length, 1);
	assert.equal((await usage(file.id))[0].title, 'Copied');
});

const item = (url: string) => ({ url, name: 'file', caption: '', mime_type: 'image/jpeg', size: 10 });

test('a gallery and a download collection keep their files from looking free, and let go of them', async () => {
	const inAlbum = await asset('album-picture.jpg');
	const inDownloads = await asset('download-file.jpg');
	const album = await ok('POST', '/albums', { title: 'Trip', locale: 'id', status: 'draft', items: [item(inAlbum.url)], activity_date: '' });
	const downloads = await ok('POST', '/download-collections', { title: 'Forms', locale: 'id', status: 'draft', items: [item('/uploads/media/other.jpg'), item(inDownloads.url)], activity_date: '' });

	const [albumUse] = await usage(inAlbum.id);
	assert.deepEqual([albumUse.id, albumUse.kind, albumUse.places, albumUse.href], [album.id, 'Gallery', ['Item 1'], '/gundala-admin/d/albums']);
	const [downloadUse] = await usage(inDownloads.id);
	assert.deepEqual([downloadUse.kind, downloadUse.places, downloadUse.href], ['Download collection', ['Item 2'], '/gundala-admin/d/downloads']);
	await fails('DELETE', `/media/${inAlbum.id}`, undefined, 400, /used in 1 place.*Trip/);

	// Taking the file out of the items frees it; a change that leaves the items alone keeps the rows
	await ok('PUT', `/albums/${album.id}`, { title: 'Trip renamed' });
	assert.equal((await usage(inAlbum.id)).length, 1);
	await ok('PUT', `/albums/${album.id}`, { items: [] });
	assert.deepEqual(await usage(inAlbum.id), []);

	await ok('DELETE', `/download-collections/${downloads.id}`);
	assert.deepEqual(await usage(inDownloads.id), []);
	assert.deepEqual(await db.select().from(MediaUsageTable).where(eq(MediaUsageTable.source_id, downloads.id)), []);
});

test('the favicon of the website information counts as a use of the file', async () => {
	const icon = await asset('favicon-use.png');
	await ok('PUT', '/site/information', { ...DEFAULT_INFORMATION, faviconUrl: icon.url });

	const [use] = await usage(icon.id);
	assert.deepEqual([use.kind, use.title, use.places, use.href], ['Setting', 'Website information', ['Favicon'], '/gundala-admin/d/information']);
	await fails('DELETE', `/media/${icon.id}`, undefined, 400, /used in 1 place.*Website information/);

	await ok('PUT', '/site/information', { ...DEFAULT_INFORMATION, faviconUrl: '' });
	assert.deepEqual(await usage(icon.id), []);
});

test('the data upgrade fills the usage of collections and the favicon saved before, and a second run changes nothing', async () => {
	const inCollection = await asset('before-collection.jpg');
	const icon = await asset('before-favicon.png');
	const [old] = await db
		.insert(CollectionsTable)
		.values({ kind: 'album', locale: 'id', title: 'Saved before', slug: 'saved-before-album', items: [item(inCollection.url)] })
		.returning();
	await db.execute(sql`INSERT INTO site_settings (key, value) VALUES ('information', ${JSON.stringify({ ...DEFAULT_INFORMATION, faviconUrl: icon.url })}::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`);
	assert.deepEqual(await usage(inCollection.id), []);
	assert.deepEqual(await usage(icon.id), []);

	await db.transaction((tx) => upgradeToSix(tx));
	assert.equal((await usage(inCollection.id))[0].id, old.id);
	assert.equal((await usage(icon.id))[0].title, 'Website information');

	await db.transaction((tx) => upgradeToSix(tx));
	assert.equal((await usage(inCollection.id)).length, 1);
	assert.equal((await usage(icon.id)).length, 1);
});

test('an address that carries the id of a file counts as a use of it, wherever the file is kept', async () => {
	const file = await asset('stable.jpg');
	const inText = await asset('stable-text.jpg');
	const address = mediaAddress(file);
	const entry = await page('Stable');
	await save(entry, section(picture(address), element('text', { html: `<p>x</p><img src="${mediaAddress(inText)}">` })));

	const [use] = await usage(file.id);
	assert.deepEqual([use.id, use.places], [entry.id, ['Section 1, column 1, element 1']]);
	assert.equal((await usage(inText.id)).length, 1);
	await fails('DELETE', `/media/${file.id}`, undefined, 400, /used in 1 place.*Stable/);

	// The file moving to another storage changes its own address, not the one in the page
	await db.update(MediaAssetsTable).set({ url: 'https://cdn.test/moved.jpg' }).where(eq(MediaAssetsTable.id, file.id));
	const saved = await ok('GET', `/pages/${entry.id}`);
	await save(saved, section(picture(address)), section(picture(address)));
	assert.deepEqual((await usage(file.id))[0].places, ['Section 1, column 1, element 1', 'Section 2, column 1, element 1']);
	assert.deepEqual(await usage(inText.id), []);
});

test('an address with the id of a file that is not in the library is not a use of anything', async () => {
	const entry = await page('Unknown id');
	await save(entry, section(picture('/media/3f0a8c1e-5b2d-4c6a-9e71-0d4b2a6c8f10/ghost.jpg')));

	assert.deepEqual(await db.select().from(MediaUsageTable).where(eq(MediaUsageTable.source_id, entry.id)), []);
});

test('addresses are replaced wherever they sit, including inside text, and nothing else is touched', () => {
	const known: Record<string, string> = { '/uploads/media/a.jpg': '/media/1/a.jpg', 'https://cdn.test/b.jpg': '/media/2/b.jpg' };
	const addressOf = (url: string) => known[url];
	const before = {
		url: '/uploads/media/a.jpg',
		list: [{ imageUrl: 'https://cdn.test/b.jpg' }, { imageUrl: 'https://elsewhere.test/c.jpg' }],
		html: '<p>x</p><img src="/uploads/media/a.jpg"><a href="https://cdn.test/b.jpg">b</a><div style="background:url(\'https://cdn.test/b.jpg\')"></div><a href="/about">about</a>',
		plain: 'a text that mentions /uploads/media/a.jpg but is not one',
		count: 3,
		nothing: null,
	};
	const after = rewriteAddresses(before, addressOf);

	assert.equal(after.url, '/media/1/a.jpg');
	assert.deepEqual(after.list, [{ imageUrl: '/media/2/b.jpg' }, { imageUrl: 'https://elsewhere.test/c.jpg' }]);
	assert.equal(after.html, '<p>x</p><img src="/media/1/a.jpg"><a href="/media/2/b.jpg">b</a><div style="background:url(\'/media/2/b.jpg\')"></div><a href="/about">about</a>');
	assert.deepEqual([after.plain, after.count, after.nothing], [before.plain, 3, null]);
	assert.equal(before.url, '/uploads/media/a.jpg');
	assert.deepEqual(rewriteAddresses(after, addressOf), after);
});

test('the data upgrade moves saved pages, versions, covers, collections and the favicon to id-carrying addresses, and a second run changes nothing', async () => {
	const [onPage, inText, onCover, inVersion, inItems, icon] = await Promise.all(['seven-page.jpg', 'seven-text.jpg', 'seven-cover.jpg', 'seven-version.jpg', 'seven-item.jpg', 'seven-icon.png'].map((name) => asset(name)));
	const outside = 'https://elsewhere.test/outside.jpg';
	const doc = (...urls: string[]) => ({ sections: urls.map((url) => section(picture(url))) }) as unknown as TPageDocument;

	const [saved] = await db
		.insert(PagesTable)
		.values({ locale: 'id', type: 'post', title: 'Saved with storage addresses', slug: 'seven-saved', cover_url: onCover.url, document: doc(onPage.url, outside) })
		.returning();
	const [html] = await db
		.insert(PagesTable)
		.values({ locale: 'id', title: 'Text', slug: 'seven-text', document: { sections: [section(element('text', { html: `<p>x</p><img src="${inText.url}">` }))] } as unknown as TPageDocument })
		.returning();
	await db.insert(PageVersionsTable).values({ page_id: saved.id, version: 1, title: 'v1', document: doc(inVersion.url) });
	const [album] = await db.insert(CollectionsTable).values({ kind: 'album', locale: 'id', title: 'Seven album', slug: 'seven-album', items: [item(inItems.url)] }).returning();
	await db.execute(sql`INSERT INTO site_settings (key, value) VALUES ('information', ${JSON.stringify({ ...DEFAULT_INFORMATION, faviconUrl: icon.url })}::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`);

	const snapshot = async () =>
		JSON.stringify([
			await db.select().from(PagesTable).where(eq(PagesTable.id, saved.id)),
			await db.select().from(PagesTable).where(eq(PagesTable.id, html.id)),
			await db.select().from(PageVersionsTable).where(eq(PageVersionsTable.page_id, saved.id)),
			await db.select().from(CollectionsTable).where(eq(CollectionsTable.id, album.id)),
			(await db.execute(sql`SELECT value FROM site_settings WHERE key = 'information'`))[0],
		]);
	const before = await snapshot();
	assert.ok(before.includes(onPage.url) && before.includes(icon.url));

	await db.transaction((tx) => upgradeToSeven(tx));
	const after = await snapshot();
	for (const file of [onPage, inText, onCover, inVersion, inItems, icon]) {
		assert.ok(after.includes(mediaAddress(file)), file.name);
		assert.ok(!after.includes(file.url), `${file.name} still at its storage address`);
	}
	// What is not in the library stays as it was
	assert.ok(after.includes(outside));

	// The usage is read from the new addresses
	assert.deepEqual((await usage(onPage.id)).map((use) => use.id), [saved.id]);
	assert.deepEqual((await usage(onCover.id)).map((use) => use.places), [['Cover']]);
	assert.equal((await usage(inText.id))[0].id, html.id);
	assert.equal((await usage(inVersion.id)).length, 0);
	assert.equal((await usage(inItems.id))[0].id, album.id);
	assert.equal((await usage(icon.id))[0].title, 'Website information');

	await db.transaction((tx) => upgradeToSeven(tx));
	assert.equal(await snapshot(), after);
});
