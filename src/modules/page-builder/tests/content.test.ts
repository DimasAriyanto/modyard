import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBlockSection } from '@/modules/page-builder/ui/document';
import type { TPageSection } from '@/modules/page-builder/contracts';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

const heading = (text: string) => ({
	id: `s-${Math.random()}`,
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [
		{
			id: `c-${Math.random()}`,
			width: { desktop: 12, tablet: 12, mobile: 12 },
			elements: [{ id: `e-${Math.random()}`, type: 'heading', settings: { align: 'left' }, content: { text, level: 1 } }],
		},
	],
});
const category = (name: string, extra: object = {}) => ok('POST', '/post-categories', { name, locale: 'id', is_active: true, ...extra });
const post = (title: string, category_id: string, extra: object = {}) =>
	ok('POST', '/posts', { title, category_id, locale: 'id', seo_description: `Tentang ${title}`, ...extra });
const write = (entry: { id: string; revision: number }, ...sections: unknown[]) =>
	ok('PUT', `/posts/${entry.id}/document`, { revision: entry.revision, document: { sections } });
const publish = async (entry: { id: string; revision: number }) => {
	await write(entry, heading('Isi'));
	return ok('POST', `/posts/${entry.id}/publish`);
};
const publicTitles = async (query = '') =>
	(await call('GET', `/posts/public?locale=id${query}`)).data.posts.map((item: { title: string }) => item.title);
const sitemapPaths = async () => (await ok('GET', '/site/public/sitemap')).map((item: { path: string }) => item.path);
const picture = { url: '/uploads/media/a.jpg', name: 'Foto', caption: '', mime_type: 'image/jpeg', size: 10 };

test('a post is listed only once published, and not before its date', async () => {
	const news = await category('Berita');
	const first = await post('Kabar Pertama', news.id);
	assert.deepEqual([first.type, first.status, first.slug], ['post', 'draft', 'kabar-pertama']);
	assert.deepEqual(await publicTitles(), []);

	await publish(first);
	assert.deepEqual(await publicTitles(), ['Kabar Pertama']);
	assert.ok((await sitemapPaths()).includes('/posts'));
	assert.ok((await call('GET', `/posts/public/slug/${first.slug}?locale=id`)).data.updated_at);

	const later = await post('Kabar Besok', news.id, { published_at: new Date(Date.now() + 86_400_000).toISOString() });
	await publish(later);
	assert.deepEqual(await publicTitles(), ['Kabar Pertama']);
	assert.equal((await call('GET', '/posts/public/slug/kabar-besok')).status, 404);

	await ok('PUT', `/posts/${first.id}`, { status: 'archived' });
	assert.deepEqual(await publicTitles(), []);
	await ok('PUT', `/posts/${first.id}`, { status: 'published' });
	assert.deepEqual(await publicTitles(), ['Kabar Pertama']);
});

test('the post page carries its category and related posts', async () => {
	const [news] = await ok('GET', '/post-categories?search=berita');
	const other = await category('Prestasi');
	await publish(await post('Kabar Kedua', news.id));
	await publish(await post('Juara', other.id));

	const found = (await ok('GET', '/posts/public/slug/kabar-kedua')) as { category: { slug: string }; related: { title: string }[] };
	assert.equal(found.category.slug, 'berita');
	assert.deepEqual(found.related.map((item) => item.title), ['Kabar Pertama']);
	assert.deepEqual(await publicTitles('&category=prestasi'), ['Juara']);
	assert.deepEqual(await publicTitles('&category=tidak-ada'), []);
});

test('pages and posts do not share addresses or lists', async () => {
	const [news] = await ok('GET', '/post-categories?search=berita');
	await ok('POST', '/pages', { title: 'Agenda', locale: 'id', is_home: false });
	const entry = await post('Agenda', news.id);
	// An address the app uses at the top of the site is free under /posts
	await post('Login', news.id);

	assert.equal((await call('GET', `/pages/${entry.id}`)).status, 404);
	const pages = await ok('GET', '/pages?limit=50');
	assert.ok(pages.every((item: { type: string }) => item.type === 'page'));
	await fails('POST', '/posts', { title: 'Agenda', category_id: news.id, locale: 'id', seo_description: 'x' }, 400, /already uses/);
});

test('categories nest within one language, without loops', async () => {
	const parent = await category('Akademik');
	const child = await category('Lomba', { parent_id: parent.id });
	await fails('PUT', `/post-categories/${parent.id}`, { parent_id: child.id }, 400, /under itself/);
	await fails('POST', '/post-categories', { name: 'News', locale: 'en', is_active: true, parent_id: parent.id }, 400, /same language/);
	await fails('POST', '/posts', { title: 'Salah', category_id: parent.id, locale: 'en', seo_description: 'x' }, 400, /same language/);

	const entry = await post('Lomba Cerdas', child.id);
	await ok('DELETE', `/post-categories/${child.id}`);
	assert.equal((await ok('GET', `/posts/${entry.id}`)).category_id, null);
});

test('albums and download lists show once published', async () => {
	const album = await ok('POST', '/albums', { title: 'Wisuda', locale: 'id', status: 'draft', items: [picture], activity_date: '' });
	assert.equal(album.slug, 'wisuda');
	assert.equal((await call('GET', '/albums/public/slug/wisuda')).status, 404);

	await ok('PUT', `/albums/${album.id}`, { status: 'published', activity_date: '2026-05-01' });
	assert.equal((await ok('GET', '/albums/public/slug/wisuda')).items.length, 1);
	assert.deepEqual((await ok('GET', '/albums/public?locale=id')).map((item: { slug: string }) => item.slug), ['wisuda']);

	// The two kinds are kept apart
	assert.deepEqual(await ok('GET', '/download-collections'), []);
	await ok('POST', '/download-collections', { title: 'Wisuda', locale: 'id', status: 'published', items: [] });
	assert.equal((await call('GET', `/download-collections/${album.id}`)).status, 404);
	await fails('POST', '/albums', { title: 'Wisuda', locale: 'id', status: 'draft', items: [] }, 400, /already uses/);
	await fails('POST', '/albums', { title: 'Jahat', locale: 'id', status: 'draft', items: [{ ...picture, url: 'javascript:alert(1)' }] }, 400, /./);
});

test('blocks list the published content they point at', async () => {
	const [album] = await ok('GET', '/albums?search=wisuda');
	const latest = createBlockSection('latest-posts');
	const gallery = createBlockSection('album') as TPageSection & { block: { album_id: string } };
	gallery.block.album_id = album.id;

	const data = await ok('POST', '/pages/blocks', { locale: 'id', document: { sections: [latest, gallery] } });
	assert.ok(data[latest.id].posts.length > 0);
	assert.equal(data[gallery.id].collection.slug, 'wisuda');

	let home = await ok('POST', '/pages', { title: 'Depan', locale: 'id', is_home: true });
	home = await ok('PUT', `/pages/${home.id}/document`, { revision: home.revision, document: { sections: [latest, gallery] } });
	await ok('POST', `/pages/${home.id}/publish`);
	const shown = (await call('GET', '/pages/public/home?locale=id')).data;
	assert.equal(shown.blocks[gallery.id].collection.slug, 'wisuda');
});

test('the media library records files and keeps folders that still hold some', async () => {
	const folder = await ok('POST', '/media/folders', { name: 'Kegiatan' });
	const file = { folder_id: folder.id, name: 'a.jpg', url: '/uploads/media/a.jpg', path: 'media/a.jpg', mime_type: 'image/jpeg', size: 10 };
	await fails('POST', '/media', { ...file, path: 'avatar/a.jpg' }, 400, /./);
	await fails('POST', '/media', { ...file, path: 'media/../a.jpg' }, 400, /./);
	const asset = await ok('POST', '/media', file);

	await fails('DELETE', `/media/folders/${folder.id}`, undefined, 400, /Empty the folder/);
	await ok('DELETE', `/media/${asset.id}`);
	await ok('DELETE', `/media/folders/${folder.id}`);
});

test('each kind of content has its own permission', async () => {
	const writer = await createUser('writer', ['menu.post.view', 'menu.post.manage']);
	assert.equal((await call('GET', '/posts', undefined, writer)).status, 200);
	assert.equal((await call('GET', '/post-categories', undefined, writer)).status, 200);
	for (const path of ['/pages', '/albums', '/download-collections', '/media']) {
		assert.equal((await call('GET', path, undefined, writer)).status, 403, path);
	}
});

test('a category in another language brings the translated posts and addresses with it', async () => {
	const kabar = await category('Warta');
	const entry = await publish(await post('Panen Raya', kabar.id));
	// Translated before its category is
	const copy = await ok('POST', `/posts/${entry.id}/translations`, { locale: 'en' });
	assert.equal(copy.category_id, null);

	const news = await ok('POST', '/post-categories', { name: 'Harvest', locale: 'en', is_active: true, translation_of: kabar.id });
	assert.equal(news.translation_group, kabar.translation_group);
	assert.equal((await ok('GET', `/posts/${copy.id}`)).category_id, news.id);
	await fails('POST', '/post-categories', { name: 'Again', locale: 'en', is_active: true, translation_of: kabar.id }, 400, /already has a version/);
	await fails('PUT', `/post-categories/${news.id}`, { locale: 'id' }, 400, /already has a version/);

	await ok('POST', `/posts/${copy.id}/publish`);
	const listing = async (query: string) => (await call('GET', `/posts/public?${query}`)).data;
	// An address leads to the visitor's version, and without a choice is shown as it is
	assert.equal((await listing('category=warta&locale=en')).category_slug, 'harvest');
	assert.equal((await listing('category=harvest&locale=id')).category_slug, 'warta');
	const asWritten = await listing('category=harvest');
	assert.deepEqual([asWritten.category, asWritten.posts.length], ['Harvest', 1]);

	// A block that names one language's category shows the posts of the page's language
	const page = await ok('POST', '/pages', { title: 'Panen', locale: 'en', is_home: false });
	const block = createBlockSection('latest-posts');
	(block.block as { category_id: string }).category_id = kabar.id;
	await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [block] } });
	const shown = await ok('POST', `/pages/${page.id}/publish`).then(() => call('GET', `/pages/public/slug/${page.slug}?locale=en`));
	assert.deepEqual(Object.values(shown.data.blocks as Record<string, { posts: { title: string }[] }>)[0].posts.map((item) => item.title), ['Panen Raya']);

	// Made by hand with the same address, it belongs to the category too
	const manual = await category('Warta', { locale: 'en', slug: 'warta' });
	assert.notEqual(manual.translation_group, kabar.translation_group);
	const agenda = await category('Agenda Kota', { slug: 'agenda-kota' });
	assert.equal((await category('City', { locale: 'en', slug: 'agenda-kota' })).translation_group, agenda.translation_group);
});

test('an album and its other language are one entry, with an address each', async () => {
	const fields = { status: 'published', items: [picture] };
	const album = await ok('POST', '/albums', { ...fields, title: 'Pentas', locale: 'id' });
	const copy = await ok('POST', '/albums', { ...fields, title: 'Show', locale: 'en', status: 'draft', translation_of: album.id });
	assert.equal(copy.translation_group, album.translation_group);
	await fails('POST', '/albums', { ...fields, title: 'Other', locale: 'en', translation_of: album.id }, 400, /already has a version/);
	await fails('PUT', `/albums/${copy.id}`, { locale: 'id' }, 400, /already has a version/);

	const listed = await ok('GET', '/albums?search=pentas');
	assert.deepEqual([listed.length, listed[0].translations.map((item: { locale: string }) => item.locale)], [1, ['en', 'id']]);

	const open = async (slug: string, locale: string) => (await call('GET', `/albums/public/slug/${slug}?locale=${locale}`)).data.slug;
	// A draft translation is not offered yet
	assert.equal(await open('pentas', 'en'), 'pentas');
	await ok('PUT', `/albums/${copy.id}`, { status: 'published' });
	assert.deepEqual([await open('pentas', 'en'), await open('show', 'id')], ['show', 'pentas']);

	// Each language says where the other lives, the default one without a prefix
	const detail = (await ok('GET', '/albums/public/slug/pentas?locale=en')) as { path: string; alternates: { locale: string; path: string }[] };
	assert.equal(detail.path, '/en/galleries/show');
	assert.deepEqual(detail.alternates.sort((a, b) => a.locale.localeCompare(b.locale)), [
		{ locale: 'en', path: '/en/galleries/show' },
		{ locale: 'id', path: '/galleries/pentas' },
	]);
	const sitemap = (await ok('GET', '/site/public/sitemap')) as { path: string; alternates: { locale: string; path: string }[] }[];
	assert.deepEqual(sitemap.find((item) => item.path === '/en/galleries/show')?.alternates.map((item) => item.path).sort(), ['/en/galleries/show', '/galleries/pentas']);

	// A block of a translated page shows the album of its language
	const page = await ok('POST', '/pages', { title: 'Show page', locale: 'en', is_home: false });
	const block = createBlockSection('album');
	(block.block as { album_id: string }).album_id = album.id;
	await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [block] } });
	await ok('POST', `/pages/${page.id}/publish`);
	const shown = (await call('GET', `/pages/public/slug/${page.slug}?locale=en`)).data.blocks;
	assert.equal(Object.values(shown as Record<string, { collection: { slug: string } }>)[0].collection.slug, 'show');
});

test('the public post list can be searched, sorted and cut to a page size', async () => {
	const travel = await category('Perjalanan Cari');
	const food = await category('Kuliner Cari');
	const titles = ['Cari Pantai', 'Cari Gunung', 'Cari Danau'];
	for (const [index, title] of titles.entries()) {
		const entry = await post(title, index === 2 ? food.id : travel.id, { published_at: new Date(Date.now() - (index + 1) * 86_400_000).toISOString() });
		await publish(entry);
	}
	const draft = await post('Cari Draft', travel.id);
	assert.equal(draft.status, 'draft');

	// Newest first unless told otherwise
	assert.deepEqual(await publicTitles('&search=Cari'), ['Cari Pantai', 'Cari Gunung', 'Cari Danau']);
	assert.deepEqual(await publicTitles('&search=Cari&sort=oldest'), ['Cari Danau', 'Cari Gunung', 'Cari Pantai']);
	assert.deepEqual(await publicTitles('&search=Cari&sort=title'), ['Cari Danau', 'Cari Gunung', 'Cari Pantai']);

	// The words are looked for in the title and in the summary, whatever the case
	assert.deepEqual(await publicTitles('&search=gunung'), ['Cari Gunung']);
	assert.deepEqual(await publicTitles('&search=tentang%20cari%20danau'), ['Cari Danau']);
	assert.deepEqual(await publicTitles('&search=tidak-ada-ini'), []);
	// A percent sign is a letter to find, not "anything"
	assert.deepEqual(await publicTitles('&search=%25'), []);

	// A page size, and the total and number of pages follow the search
	const first = (await call('GET', '/posts/public?locale=id&search=Cari&per_page=2')).data;
	assert.deepEqual([first.posts.length, first.total, first.pages], [2, 3, 2]);
	const second = (await call('GET', '/posts/public?locale=id&search=Cari&per_page=2&page=2')).data;
	assert.deepEqual(second.posts.map((item: { title: string }) => item.title), ['Cari Danau']);
	const found = (await call('GET', '/posts/public?locale=id&search=gunung&per_page=2')).data;
	assert.deepEqual([found.total, found.pages], [1, 1]);

	// Search and a category work together, and nothing outside the limits is accepted
	assert.deepEqual(await publicTitles(`&search=Cari&category=${travel.slug}`), ['Cari Pantai', 'Cari Gunung']);
	assert.equal((await call('GET', '/posts/public?locale=id&per_page=500')).status, 400);
	assert.equal((await call('GET', '/posts/public?locale=id&sort=random')).status, 400);
});

test('a related-posts block lists the other posts of the category of the post it sits in', async () => {
	const group = await category('Terkait Blok');
	const elsewhere = await category('Lain Blok');
	for (const title of ['Terkait Satu', 'Terkait Dua', 'Terkait Tiga']) await publish(await post(title, group.id));
	await publish(await post('Terkait Asing', elsewhere.id));

	// The block goes into the document of one post, which is published as it is
	const host = await post('Terkait Tuan Rumah', group.id);
	const section = { ...createBlockSection('related-posts'), id: 'related-section' } as TPageSection;
	assert.equal((section.block as { type: string }).type, 'related-posts');
	await write(host, { ...section, block: { ...section.block, limit: 2 } });
	await ok('POST', `/posts/${host.id}/publish`);
	await publish(await post('Terkait Tuan Rumah Dua', group.id));

	const shown = (await ok('GET', '/posts/public/slug/terkait-tuan-rumah?locale=id')) as { blocks: Record<string, { posts: { title: string }[] }> };
	const titles = shown.blocks['related-section'].posts.map((item) => item.title);
	// The newest two of the same category, never the post itself and never another category
	assert.equal(titles.length, 2);
	assert.ok(!titles.includes('Terkait Tuan Rumah') && !titles.includes('Terkait Asing'));

	// A page is not a post, so the same block shows nothing there
	const page = await ok('POST', '/pages', { title: 'Halaman Terkait', locale: 'id', is_home: false });
	const saved = await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...section, block: { ...section.block, limit: 2 } }] } });
	await ok('POST', `/pages/${page.id}/publish`);
	const onPage = (await ok('GET', '/pages/public/slug/halaman-terkait?locale=id')) as { blocks: Record<string, unknown> };
	assert.equal(onPage.blocks['related-section'], undefined);

	// Only up to six posts can be asked for
	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [{ ...section, block: { ...section.block, limit: 9 } }] } }, 400, /./);
});

test('a post-list block carries the first page of posts and the categories that have some, and a page holds one', async () => {
	const withPosts = await category('Daftar Ada');
	await category('Daftar Kosong');
	const inactive = await category('Daftar Mati', { is_active: false });
	for (const title of ['Daftar Satu', 'Daftar Dua', 'Daftar Tiga', 'Daftar Empat']) await publish(await post(title, withPosts.id));
	await publish(await post('Daftar Tersembunyi', inactive.id));

	const page = await ok('POST', '/pages', { title: 'Halaman Daftar', locale: 'id', is_home: false });
	const section = { ...createBlockSection('post-list'), id: 'list-section' } as TPageSection;
	const block = { ...section.block, perPage: 3 };
	const saved = await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...section, block }] } });
	await ok('POST', `/pages/${page.id}/publish`);

	const shown = (await ok('GET', '/pages/public/slug/halaman-daftar?locale=id')) as {
		blocks: Record<string, { listing: { posts: { title: string }[]; total: number; pages: number; categories: { slug: string }[] } }>;
	};
	const { listing } = shown.blocks['list-section'];
	// The first page is as long as asked, the total is for all posts, and only categories with readable posts are offered
	assert.equal(listing.posts.length, 3);
	assert.ok(listing.total >= 4 && listing.pages === Math.ceil(listing.total / 3));
	assert.ok(listing.categories.some((item) => item.slug === 'daftar-ada'));
	assert.ok(!listing.categories.some((item) => item.slug === 'daftar-kosong' || item.slug === 'daftar-mati'));

	// The same list is reachable by the public API with the choices a visitor makes
	assert.deepEqual(await publicTitles('&search=Daftar&category=daftar-ada&per_page=3&page=2'), ['Daftar Satu']);

	// A page can hold one list, and the list must stay within its limits
	const second = { ...section, id: 'second-section', block };
	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [{ ...section, block }, second] } }, 400, /only one post list/);
	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [{ ...section, block: { ...block, perPage: 100 } }] } }, 400, /./);
	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [{ ...section, block: { ...block, view: 'table' } }] } }, 400, /./);
});
