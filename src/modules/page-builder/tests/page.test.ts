import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	addColumn,
	addSection,
	BLOCK_LABELS,
	changeBlockItems,
	changeItems,
	neighbourColumn,
	resizeColumn,
	createBlockSection,
	createElement,
	createReady,
	createSection,
	dropNode,
	duplicateNode,
	editList,
	ELEMENT_LABELS,
	findNode,
	groupNode,
	MAX_ITEMS,
	moveNode,
	removeNode,
	rowOf,
	setBlockText,
	setRowJustify,
	setContentText,
	ungroupNode,
	updateColumn,
	updateElement,
} from '@/modules/page-builder/ui/document';
import { buildPageTemplate, findPageTemplate, PAGE_TEMPLATES, PAGE_TEMPLATE_CATEGORIES } from '@/modules/page-builder/templates';
import { OVERLAY_TILES } from '@/modules/page-builder/ui/components/editor/focus-field';
import { insertTemplate, findTemplate, SECTION_TEMPLATES, TEMPLATE_CATEGORIES } from '@/modules/page-builder/templates';
import { createHistory, record, redo, undo } from '@/modules/page-builder/ui/history';
import seed from '@/modules/page-builder/server/seed';
import { IMAGE_OVERLAYS, flattenElements, pageDocumentSchema, type TBlockType, type TElementType, type TPageBlock, type TPageDocument, type TPageElement } from '@/modules/page-builder/contracts';
import { createElement as h, Fragment, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { withoutIcons } from '@/components/inline-icon';
import { findEmojis } from '@/components/emoji-list';
import { matching } from '@/components/ui/slash-menu-extension';
import { flowClasses } from '@/modules/page-builder/ui/components/render/column-style';
import { clearFlowFor, flowFor, hasFlowOverride, setFlowFor } from '@/modules/page-builder/ui/flow';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { elementBody } from '@/modules/page-builder/ui/components/render/elements';
import { hasInlineIcons, htmlWithIcons } from '@/modules/page-builder/ui/components/render/html-with-icons';
import { videoSource } from '@/modules/page-builder/ui/video';
import { ELEMENT_CONTENT, ELEMENT_ORDER } from '@/modules/page-builder/elements/content';
import { uiOf } from '@/modules/page-builder/elements/ui';
import { ELEMENT_TOOLS } from '@/modules/page-builder/ui/components/editor/tools';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

const section = (...elements: unknown[]) => ({
	id: `s-${Math.random()}`,
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [{ id: `c-${Math.random()}`, width: { desktop: 12, tablet: 12, mobile: 12 }, elements }],
});
const element = (type: string, content: object) => ({ id: `e-${Math.random()}`, type, settings: { align: 'left' }, content });
const heading = (text: string) => section(element('heading', { text, level: 1 }));
const create = (title: string, extra: object = {}) => ok('POST', '/pages', { title, locale: 'id', is_home: false, ...extra });
const save = (page: { id: string; revision: number }, ...sections: unknown[]) =>
	ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections } });
const publicHome = async (locale = 'id') => (await call('GET', `/pages/public/home?locale=${locale}`)).data;
// A heading is saved as Text, so its words are what is left of the markup
const headingText = (page: { document: TPageDocument }) =>
	(page.document.sections[0].columns[0].elements[0].content as { html: string }).html.replace(/<[^>]*>/g, '');

test('there is no home page until one is published', async () => {
	assert.equal(await publicHome(), null);

	let home = await create('Beranda', { is_home: true });
	assert.equal(home.slug, 'beranda');
	assert.equal(await publicHome(), null);
	await fails('POST', `/pages/${home.id}/publish`, undefined, 400, /at least one section/);

	home = await save(home, heading('Versi 1'));
	assert.equal(await publicHome(), null);

	await ok('POST', `/pages/${home.id}/publish`);
	assert.equal(headingText(await publicHome()), 'Versi 1');
});

test('visitors keep seeing the published copy while the draft changes', async () => {
	let home = (await ok('GET', '/pages?search=beranda'))[0];
	home = await ok('GET', `/pages/${home.id}`);
	assert.equal(home.has_unpublished_changes, false);

	home = await save(home, heading('Versi 2'));
	assert.equal(home.has_unpublished_changes, true);
	assert.equal(headingText(await publicHome()), 'Versi 1');

	home = await ok('POST', `/pages/${home.id}/publish`);
	assert.equal(home.has_unpublished_changes, false);
	assert.equal(headingText(await publicHome()), 'Versi 2');

	await ok('POST', `/pages/${home.id}/unpublish`);
	assert.equal(await publicHome(), null);
	await ok('POST', `/pages/${home.id}/publish`);
});

test('a stale editor cannot overwrite a newer save', async () => {
	const page = await create('Bentrok');
	await save(page, heading('pertama'));
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [] } }, 400, /changed somewhere else/);
});

test('there is one home page per language, and other languages fall back to it', async () => {
	assert.equal((await publicHome('en')).locale, 'id');

	const english = await create('Home', { locale: 'en', is_home: true });
	await save(english, heading('Welcome'));
	await ok('POST', `/pages/${english.id}/publish`);
	assert.equal(headingText(await publicHome('en')), 'Welcome');
	assert.equal((await publicHome('id')).slug, 'beranda');

	const second = await create('Beranda Baru', { is_home: true });
	const homes = (await ok('GET', '/pages?limit=50')).filter((p: { is_home: boolean; locale: string }) => p.is_home && p.locale === 'id');
	assert.deepEqual(homes.map((p: { id: string }) => p.id), [second.id]);
});

test('addresses are unique per language and cannot take app routes', async () => {
	await create('Tentang Kami');
	await fails('POST', '/pages', { title: 'Tentang Kami', locale: 'id', is_home: false }, 400, /already uses/);
	await create('Tentang Kami', { locale: 'en' });
	await fails('POST', '/pages', { title: 'X', slug: 'gundala-admin', locale: 'id', is_home: false }, 400, /already used by the app/);
	await fails('POST', '/pages', { title: 'Login', locale: 'id', is_home: false }, 400, /address/);
	await fails('POST', '/pages', { title: '!!!', locale: 'id', is_home: false }, 400, /address/);

	const missing = await call('GET', '/pages/public/slug/tentang-kami');
	assert.equal(missing.status, 404);
});

test('stored content cannot run script', async () => {
	const page = await create('Aman');
	const saved = await save(page, section(element('rich-text', { html: '<p onclick="x()">halo</p><script>alert(1)</script><a href="javascript:alert(1)">x</a>' })));
	const { html } = saved.document.sections[0].columns[0].elements[0].content;
	assert.doesNotMatch(html, /script|onclick|javascript:/);
	assert.match(html, /halo/);

	for (const url of ['javascript:alert(1)', 'data:text/html,x', '//evil.test']) {
		const bad = section(element('button', { label: 'x', url, variant: 'primary', newTab: false }));
		await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision, document: { sections: [bad] } }, 400, /./);
	}

	// Unknown keys are dropped rather than stored
	const extra = section(element('badge', { text: 'ok', html: '<script>' }));
	const again = await save(saved, extra);
	assert.deepEqual(again.document.sections[0].columns[0].elements[0].content, { text: 'ok' });
});

test('deleting a page removes it from the site', async () => {
	const page = await create('Sementara');
	await save(page, heading('x'));
	await ok('POST', `/pages/${page.id}/publish`);
	await ok('GET', '/pages/public/slug/sementara');
	await ok('DELETE', `/pages/${page.id}`);
	assert.equal((await call('GET', '/pages/public/slug/sementara')).status, 404);
});

test('permissions', async () => {
	const viewer = await createUser('page-viewer', ['menu.page.view']);
	assert.equal((await call('GET', '/pages', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/pages', { title: 'X', locale: 'id', is_home: false }, viewer)).status, 403);
});

test('editor operations keep the document valid', () => {
	const first = createSection(2);
	let document = addSection({ sections: [] }, first);
	const [left, right] = first.columns;
	const title = createElement('heading');
	document = updateColumn(document, left.id, (column) => ({ ...column, elements: [title, createElement('list')] }));

	document = moveNode(document, title.id, 1);
	assert.equal(document.sections[0].columns[0].elements[1].id, title.id);
	document = duplicateNode(document, title.id);
	document = duplicateNode(document, first.id);
	assert.equal(document.sections.length, 2);
	assert.equal(pageDocumentSchema.safeParse(document).success, true);

	document = removeNode(document, right.id);
	// The last column stays
	assert.equal(removeNode(document, left.id).sections[0].columns.length, 1);
	assert.equal(addColumn(document, first.id).sections[0].columns.length, 2);
	document = removeNode(document, title.id);
	assert.equal(findNode(document, title.id), null);
});

test('video addresses', () => {
	assert.equal(videoSource('https://youtu.be/dQw4w9WgXcQ')?.url, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
	assert.equal(videoSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')?.kind, 'embed');
	assert.equal(videoSource('https://vimeo.com/123456')?.url, 'https://player.vimeo.com/video/123456');
	assert.equal(videoSource('/uploads/clip.mp4')?.kind, 'file');
	assert.equal(videoSource(''), null);
});

test('every element and block starts out valid', () => {
	const column = createSection(1);
	column.columns[0].elements = (Object.keys(ELEMENT_LABELS) as TElementType[]).map(createElement);

	assert.equal(pageDocumentSchema.safeParse({ sections: [column] }).error, undefined);

	// One page each: the search box and the post list cannot share a page
	for (const type of Object.keys(BLOCK_LABELS) as TBlockType[]) {
		assert.equal(pageDocumentSchema.safeParse({ sections: [createBlockSection(type)] }).error, undefined, type);
	}
});

test('an element that has its own folder is complete and keeps its place in the tool list', () => {
	assert.equal(new Set(ELEMENT_ORDER).size, ELEMENT_ORDER.length, 'a type is listed twice');
	assert.deepEqual(Object.keys(ELEMENT_LABELS), [...ELEMENT_ORDER]);

	for (const [type, content] of Object.entries(ELEMENT_CONTENT)) {
		const ui = uiOf(type as TElementType);
		assert.ok(ui, `${type} has no editor side`);
		assert.equal(typeof ui.body, 'function');
		assert.equal(typeof ui.Fields, 'function');
		assert.ok(ui.icon);
		assert.equal(ELEMENT_LABELS[type as TElementType], content.label);

		const made = createElement(type as TElementType);
		assert.deepEqual(made.content, content.defaults);
		assert.equal(pageDocumentSchema.safeParse({ sections: [{ ...createSection(1), columns: [{ ...createSection(1).columns[0], elements: [made] }] }] }).error, undefined);
	}

	// The tool list follows the order, less the kinds that are not offered
	const offered = ELEMENT_TOOLS.map((tool) => tool.id);
	assert.deepEqual(offered, ELEMENT_ORDER.filter((type) => !['heading', 'paragraph', 'rich-text', 'group'].includes(type)));
	assert.ok(ELEMENT_TOOLS.every((tool) => tool.icon !== undefined && tool.label !== ''));
});

test('the elements in their own folders are drawn as they always were', () => {
	const draw = (item: TPageElement, editing = false) => {
		const body = elementBody(item, { sections: [] }, undefined, editing);

		return body === null ? null : renderToStaticMarkup(body as ReactElement);
	};
	const made = (type: TElementType, content: object) => ({ ...createElement(type), content }) as TPageElement;

	assert.equal(draw(made('badge', { text: 'Hi' })), '<span class="inline-flex rounded-full border border-current/30 px-3 py-1 text-xs font-medium">Hi</span>');
	assert.equal(draw(made('badge', { text: '' })), null);

	const progress = draw(made('progress', { label: 'Skill', value: 80, showValue: true }));
	assert.ok(progress?.includes('role="progressbar"') && progress.includes('aria-valuenow="80"') && progress.includes('width:80%') && progress.includes('80%'));
	assert.equal(draw(made('progress', { label: '', value: 40, showValue: false })), null);

	const alert = draw(made('alert', { variant: 'danger', title: 'Careful', text: 'Hot' }));
	assert.ok(alert?.includes('role="note"') && alert.includes('border-destructive/30 bg-destructive/10') && alert.includes('Careful') && alert.includes('Hot'));
	assert.equal(draw(made('alert', { variant: 'info', title: '', text: '' })), null);

	// On the canvas the number stands still; on the page it counts up from where it starts
	const counter = made('counter', { value: 1500, prefix: '$', suffix: '+', label: 'Sold' });
	assert.ok(draw(counter, true)?.includes('$1,500+'));
	assert.ok(draw(counter)?.includes('Sold'));

	// The ones moved in the second round
	assert.equal(draw(made('video', { url: '' })), null);
	assert.equal(draw(made('image-collage', { items: [] })), null);
	assert.equal(draw(made('button', { label: '', url: '', variant: 'primary', newTab: false })), null);
	assert.ok(draw(made('button', { label: 'Go', url: '/a', variant: 'primary', newTab: false }))?.includes('href="/a"'));
	assert.ok(draw(made('quote', { text: 'Said', author: 'Ann' }))?.includes('Ann'));
	assert.ok(draw(made('list', { items: ['One'], ordered: true }))?.includes('<ol'));

	// A contents list reads the headings of the whole page, so the element is given the document
	const heading = { ...createElement('heading'), content: { text: 'Chapter', level: 2 } } as TPageElement;
	const contents = made('table-of-contents', { title: 'Inside' });
	const column = { ...createSection(1).columns[0], elements: [heading, contents] };
	const contentsHtml = renderToStaticMarkup(elementBody(contents, { sections: [{ ...createSection(1), columns: [column] }] }) as ReactElement);
	assert.ok(contentsHtml.includes('Chapter') && contentsHtml.includes(`#h-${heading.id}`));

	// The last round: running text, pictures, tables, cards and forms
	assert.equal(draw(made('heading', { text: '', level: 2 })), null);
	assert.ok(draw(made('heading', { text: 'Hi', level: 3 }))?.startsWith('<h3'));
	assert.equal(draw(made('image', { url: '', alt: '', caption: '', link: '' })), null);
	assert.ok(draw(made('image', { url: '/a.png', alt: 'A', caption: 'Cap', link: '' }))?.includes('Cap'));
	assert.equal(draw(made('table', { rows: [['', '']], header: false, caption: '' })), null);
	assert.ok(draw(made('table', { rows: [['H'], ['V']], header: true, caption: '' }))?.includes('<th'));
	assert.equal(draw(made('paragraph', { text: '' })), null);
	assert.equal(draw(made('form', { form_id: 'x' })), null);
});

test('a section holds either columns or a block, and block links are checked', async () => {
	const page = await create('Blok');
	const hero = createBlockSection('hero');
	const saved = await save(page, hero);
	assert.equal(saved.document.sections[0].block.type, 'hero');

	const reject = (broken: unknown) =>
		fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision, document: { sections: [broken] } }, 400, /./);
	await reject({ ...hero, columns: createSection(1).columns });
	await reject({ ...createSection(1), columns: [] });
	await reject({ ...hero, block: { ...hero.block, primaryUrl: 'javascript:alert(1)' } });
	const carousel = createBlockSection('carousel');
	assert.ok(carousel.block?.type === 'carousel');
	carousel.block.items[0].imageUrl = 'javascript:alert(1)';
	await reject(carousel);
});

test('dragging moves sections, columns and elements', () => {
	const two = createSection(2);
	const one = createSection(1);
	const hero = createBlockSection('hero');
	const [left, right] = two.columns;
	const [a, b] = [createElement('heading'), createElement('badge')];
	left.elements = [a, b];
	const document: TPageDocument = { sections: [two, one, hero] };
	const ids = (list: { id: string }[]) => list.map((item) => item.id);
	const drop = (source: Parameters<typeof dropNode>[1], targetId: string | null, after: boolean) => dropNode(document, source, { targetId, after });

	// within a column, downwards and upwards
	assert.deepEqual(ids(drop({ id: a.id }, b.id, true)!.document.sections[0].columns[0].elements), [b.id, a.id]);
	assert.deepEqual(ids(drop({ id: b.id }, a.id, false)!.document.sections[0].columns[0].elements), [b.id, a.id]);
	// into another column, and a new one from the palette
	const moved = drop({ id: a.id }, right.id, false)!.document.sections[0].columns;
	assert.deepEqual([ids(moved[0].elements), ids(moved[1].elements)], [[b.id], [a.id]]);
	const added = drop({ element: 'video' }, a.id, false)!;
	assert.equal(added.document.sections[0].columns[0].elements[0].id, added.id);

	// sections
	assert.deepEqual(ids(drop({ id: two.id }, hero.id, true)!.document.sections), [one.id, hero.id, two.id]);
	assert.deepEqual(ids(drop({ id: hero.id }, two.id, false)!.document.sections), [hero.id, two.id, one.id]);
	assert.deepEqual(ids(drop({ id: two.id }, null, false)!.document.sections), [one.id, hero.id, two.id]);
	assert.equal(drop({ block: 'gallery' }, one.id, true)!.document.sections[2].block?.type, 'gallery');

	// columns, also into another section
	assert.deepEqual(ids(drop({ id: right.id }, left.id, false)!.document.sections[0].columns), [right.id, left.id]);
	const across = drop({ id: right.id }, one.columns[0].id, true)!.document;
	assert.deepEqual([across.sections[0].columns.length, across.sections[1].columns.length], [1, 2]);

	// refused: a section's only column leaving, nodes onto the wrong kind, onto itself
	assert.equal(drop({ id: one.columns[0].id }, left.id, true), null);
	assert.equal(drop({ id: a.id }, one.id, true), null);
	assert.equal(drop({ id: two.id }, a.id, true), null);
	assert.equal(drop({ id: a.id }, a.id, true), null);
	assert.equal(drop({ element: 'badge' }, hero.id, true), null);
});

test('undo and redo step through changes, merging quick typing', () => {
	const doc = (): TPageDocument => ({ sections: [createSection(1)] });
	const [first, second, third, fourth] = [doc(), doc(), doc(), doc()];

	let history = record(createHistory(first), second, 'e1', 1000);
	history = record(history, third, 'e1', 1500);
	assert.equal(history.past.length, 1);
	history = record(history, fourth, 'e1', 9000);
	assert.equal(history.past.length, 2);

	history = undo(history);
	assert.equal(history.present, third);
	history = undo(history);
	assert.equal(history.present, first);
	assert.equal(undo(history), history);
	history = redo(history);
	assert.equal(history.present, third);

	// A new change drops what could have been redone
	history = record(history, second, null, 10_000);
	assert.equal(history.future.length, 0);
});

test('the demo pages pass validation', async () => {
	for (const entry of await ok('GET', '/pages?limit=100')) {
		for (const version of entry.translations) await ok('DELETE', `/pages/${version.id}`);
	}
	const result = await seed();
	assert.match(result, /4 pages/);
	// The pages the footer links to
	assert.match(result, /6 legal pages/);
	for (const slug of ['about', 'privacy-policy', 'terms-of-service']) {
		assert.equal((await call('GET', `/pages/public/slug/${slug}?locale=id`)).status, 200, slug);
	}

	for (const summary of await ok('GET', '/pages')) {
		const { document } = await ok('GET', `/pages/${summary.id}`);
		assert.equal(pageDocumentSchema.safeParse(document).error, undefined, summary.slug);
	}
});

test('a page and its other language are one entry of the list', async () => {
	const document = { sections: [{ id: 's1', settings: { background: 'none', padding: 'md', width: 'contained' }, columns: [{ id: 'c1', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [{ id: 'e1', type: 'heading', settings: { align: 'left' }, content: { text: 'Kami', level: 1 } }] }] }] };
	const original = await ok('POST', '/pages', { title: 'Profil', locale: 'id', is_home: false });
	await ok('PUT', `/pages/${original.id}/document`, { revision: original.revision, document });
	await ok('POST', `/pages/${original.id}/publish`);

	// The copy is a draft with the same content, ready to be translated
	const copy = await ok('POST', `/pages/${original.id}/translations`, { locale: 'en' });
	assert.deepEqual([copy.locale, copy.slug, copy.status, copy.document.sections.length], ['en', 'profil', 'draft', 1]);
	await fails('POST', `/pages/${original.id}/translations`, { locale: 'en' }, 400, /already has a version/);
	await fails('PUT', `/pages/${copy.id}`, { locale: 'id', slug: 'lain' }, 400, /already has a version/);

	const listed = await ok('GET', '/pages?search=profil');
	assert.equal(listed.length, 1);
	assert.deepEqual(listed[0].translations.map((version: { locale: string }) => version.locale), ['en', 'id']);
	assert.equal(listed[0].locale, 'id');

	// Under an address of its own, either one leads to the visitor's version
	await ok('PUT', `/pages/${copy.id}`, { slug: 'about-profile', title: 'Profile' });
	await ok('POST', `/pages/${copy.id}/publish`);
	const shown = async (slug: string, locale?: string) => (await call('GET', `/pages/public/slug/${slug}${locale ? `?locale=${locale}` : ''}`)).data.slug;
	assert.equal(await shown('profil', 'en'), 'about-profile');
	assert.equal(await shown('about-profile', 'id'), 'profil');
	// Without a language chosen, the address says which one is meant
	assert.equal(await shown('about-profile'), 'about-profile');
	assert.equal(await shown('profil'), 'profil');

	// Each language says where the other lives, the default one without a prefix
	const detail = (await ok('GET', '/pages/public/slug/profil?locale=en')) as { path: string; alternates: { locale: string; path: string }[] };
	assert.equal(detail.path, '/en/about-profile');
	assert.deepEqual(detail.alternates.sort((a, b) => a.locale.localeCompare(b.locale)), [
		{ locale: 'en', path: '/en/about-profile' },
		{ locale: 'id', path: '/profil' },
	]);
	const sitemap = (await ok('GET', '/site/public/sitemap')) as { path: string; alternates: { locale: string; path: string }[] }[];
	assert.deepEqual(sitemap.find((item) => item.path === '/en/about-profile')?.alternates.map((item) => item.path).sort(), ['/en/about-profile', '/profil']);
	assert.deepEqual(sitemap.find((item) => item.path === '/profil')?.alternates.map((item) => item.path).sort(), ['/en/about-profile', '/profil']);

	// An unpublished version is not led to
	await ok('POST', `/pages/${copy.id}/unpublish`);
	assert.equal(await shown('profil', 'en'), 'profil');

	await ok('DELETE', `/pages/${copy.id}`);
	assert.equal((await ok('GET', '/pages?search=profil'))[0].translations.length, 1);

	// Made by hand with the same address, it still belongs to it
	await ok('POST', '/pages', { title: 'Profile', slug: 'profil', locale: 'en', is_home: false });
	assert.equal((await ok('GET', '/pages?search=profil'))[0].translations.length, 2);
});

test('the version of a post takes the category of its language', async () => {
	const category = (name: string, locale: string) => ok('POST', '/post-categories', { name, slug: 'cerita', locale, is_active: true });
	const id = await category('Cerita', 'id');
	const en = await category('Stories', 'en');
	const post = await ok('POST', '/posts', { title: 'Kisah', category_id: id.id, locale: 'id', seo_description: 'Sebuah kisah' });

	const copy = await ok('POST', `/posts/${post.id}/translations`, { locale: 'en' });
	assert.deepEqual([copy.category_id, copy.seo_description, copy.translations.length], [en.id, 'Sebuah kisah', 2]);
});

test('an element keeps its appearance settings, and an old page without them stays valid', async () => {
	const styled = {
		...element('paragraph', { text: 'Styled' }),
		settings: { align: 'center', spaceBefore: 'lg', spaceAfter: 'sm', width: 'narrow', textSize: 'lg', color: 'muted', hideOn: ['mobile'] },
	};
	const page = await save(await create('Gaya elemen'), section(styled), heading('Old page'));

	const saved = page.document.sections[0].columns[0].elements[0].settings;
	assert.deepEqual(saved, styled.settings);
	assert.deepEqual(page.document.sections[1].columns[0].elements[0].settings, { align: 'left' });

	for (const settings of [{ ...styled.settings, color: '#ff0000' }, { ...styled.settings, hideOn: ['watch'] }, { ...styled.settings, spaceBefore: 'huge' }]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section({ ...styled, settings })] } }, 400, /Validation failed/);
	}
});

const group = (flow: string, elements: object[], extra: object = {}) => element('group', { flow, elements, ...extra });

test('the editor finds, moves, copies and removes elements inside groups', () => {
	const make = (type: TElementType) => createElement(type);
	const [one, two, three] = [make('badge'), make('badge'), make('badge')];
	const inner = { ...make('group'), content: { flow: 'row', elements: [one, two] } } as TPageElement;
	const outer = createSection(1);
	let document: TPageDocument = { sections: [outer] };
	document = updateColumn(document, outer.columns[0].id, (column) => ({ ...column, elements: [inner, three] }));

	const found = findNode(document, two.id);
	assert.equal(found?.kind === 'element' && found.groups.map((g) => g.id).join(), inner.id);
	assert.equal(found?.kind === 'element' && found.index, 1);

	// Move within the group, and copy: the copy sits after the original with new ids
	document = moveNode(document, two.id, -1);
	assert.deepEqual(((findNode(document, inner.id) as { element: { content: { elements: { id: string }[] } } }).element.content.elements).map((e) => e.id), [two.id, one.id]);
	document = duplicateNode(document, inner.id);
	const columnIds = document.sections[0].columns[0].elements.map((e) => e.id);
	assert.equal(columnIds.length, 3);
	const copy = document.sections[0].columns[0].elements[1] as Extract<TPageElement, { type: 'group' }>;
	assert.notEqual(copy.id, inner.id);
	assert.ok(copy.content.elements.every((e) => e.id !== one.id && e.id !== two.id));

	// Remove an element inside a group, and edit one in place
	document = removeNode(document, one.id);
	assert.equal(findNode(document, one.id), null);
	document = updateElement(document, { ...two, settings: { align: 'center' } } as TPageElement);
	const moved = findNode(document, two.id);
	assert.equal(moved?.kind === 'element' && moved.element.settings.align, 'center');
});

test('an element is put in a row or a stack with the next one, and taken out again', () => {
	const [a, b, c] = [createElement('button'), createElement('button'), createElement('badge')];
	a.settings.align = 'center';
	const section = createSection(1);
	let document: TPageDocument = updateColumn({ sections: [section] }, section.columns[0].id, (column) => ({ ...column, elements: [a, b, c] }));

	const row = groupNode(document, a.id, 'row')!;
	document = row.document;
	const grouped = findNode(document, row.id);
	assert.ok(grouped?.kind === 'element' && grouped.element.type === 'group');
	if (grouped?.kind === 'element' && grouped.element.type === 'group') {
		assert.deepEqual(grouped.element.content.elements.map((e) => e.id), [a.id, b.id]);
		assert.equal(grouped.element.content.flow, 'row');
		assert.equal(grouped.element.content.justify, 'center');
	}
	assert.deepEqual(document.sections[0].columns[0].elements.map((e) => e.id), [row.id, c.id]);

	// The last element has no next one, so the group holds just it
	const alone = groupNode(document, c.id, 'stack')!;
	assert.equal(alone.document.sections[0].columns[0].elements.length, 2);

	// Taking the elements out puts them back where the group was
	const undone = ungroupNode(document, row.id);
	assert.deepEqual(undone.document.sections[0].columns[0].elements.map((e) => e.id), [a.id, b.id, c.id]);
	assert.equal(undone.id, a.id);

	// Groups nest two deep, so a third level is refused
	let deep = document;
	let target = row.id;
	for (let i = 0; i < 2; i++) {
		const next = groupNode(deep, target, 'stack');
		if (i === 0) assert.ok(next);
		if (next) {
			deep = next.document;
			target = next.id;
		}
	}
	assert.equal(groupNode(deep, target, 'row'), null);
});

test('a ready-made row is dropped as one group, with its parts inside', () => {
	const section = createSection(1);
	const columnId = section.columns[0].id;
	const document: TPageDocument = { sections: [section] };

	for (const [type, kinds] of [['icon-text', ['icon', 'text']], ['two-buttons', ['button', 'button']]] as const) {
		const dropped = dropNode(document, { ready: type }, { targetId: columnId, after: true });
		assert.ok(dropped);
		const placed = dropped.document.sections[0].columns[0].elements;
		assert.equal(placed.length, 1);
		assert.equal(placed[0].type, 'group');
		assert.deepEqual((placed[0] as Extract<TPageElement, { type: 'group' }>).content.elements.map((e) => e.type), kinds);
	}

	// What it makes is a valid page, and ids are new each time
	const [first, second] = [createReady('two-buttons'), createReady('two-buttons')];
	assert.notEqual(first.id, second.id);
	assert.ok(pageDocumentSchema.safeParse({ sections: [{ ...section, columns: [{ ...section.columns[0], elements: [first, createReady('icon-text')] }] }] }).success);

	// Inside two groups there is no room for a third
	const deepSection = createSection(1);
	const nested = { ...createElement('group'), content: { flow: 'stack', elements: [{ ...createElement('group'), content: { flow: 'stack', elements: [createElement('badge')] } }] } } as TPageElement;
	const full: TPageDocument = { sections: [{ ...deepSection, columns: [{ ...deepSection.columns[0], elements: [nested] }] }] };
	const deepest = (nested as Extract<TPageElement, { type: 'group' }>).content.elements[0] as Extract<TPageElement, { type: 'group' }>;
	assert.equal(dropNode(full, { ready: 'two-buttons' }, { targetId: deepest.content.elements[0].id, after: true }), null);
});

test('the row an element sits in is found, and moved from the element', () => {
	const [a, b, c] = [createElement('button'), createElement('button'), createElement('badge')];
	const section = createSection(1);
	const columnId = section.columns[0].id;
	let document: TPageDocument = updateColumn({ sections: [section] }, columnId, (column) => ({ ...column, elements: [a, b, c] }));
	const elementNode = (id: string) => findNode(document, id) as Extract<NonNullable<ReturnType<typeof findNode>>, { kind: 'element' }>;

	// A stacked column is no row
	assert.equal(rowOf(elementNode(a.id)), null);

	// A column laid out as a row: moving it changes the column
	document = updateColumn(document, columnId, (column) => ({ ...column, settings: { flow: 'row' } }));
	assert.deepEqual(rowOf(elementNode(a.id)), { id: columnId, justify: 'left' });
	document = setRowJustify(document, columnId, 'center');
	assert.equal(rowOf(elementNode(a.id))?.justify, 'center');
	assert.equal(elementNode(a.id).element.settings.align, 'left');

	// An element inside a group in a stacked column: the group is the row
	const grouped = groupNode(document, b.id, 'row')!;
	document = updateColumn(grouped.document, columnId, (column) => ({ ...column, settings: { flow: 'stack' } }));
	assert.deepEqual(rowOf(elementNode(b.id)), { id: grouped.id, justify: 'left' });
	document = setRowJustify(document, grouped.id, 'right');
	assert.equal(rowOf(elementNode(b.id))?.justify, 'right');
	assert.equal(rowOf(elementNode(a.id)), null);
});

test('elements are dropped into, out of and between groups, within the depth limit', () => {
	const [a, b] = [createElement('badge'), createElement('badge')];
	const empty = { ...createElement('group'), content: { flow: 'stack', elements: [] } } as TPageElement;
	const section = createSection(1);
	let document: TPageDocument = updateColumn({ sections: [section] }, section.columns[0].id, (column) => ({ ...column, elements: [a, b, empty] }));

	// An empty group takes what is dropped on it
	let dropped = dropNode(document, { id: a.id }, { targetId: empty.id, after: false });
	assert.ok(dropped);
	document = dropped.document;
	const group = findNode(document, empty.id);
	assert.deepEqual(group?.kind === 'element' && group.element.type === 'group' && group.element.content.elements.map((e) => e.id), [a.id]);

	// Beside an element of the group puts it in the group; out again by dropping beside one of the column
	dropped = dropNode(document, { id: b.id }, { targetId: a.id, after: true });
	document = dropped!.document;
	assert.equal((findNode(document, b.id) as { groups: unknown[] }).groups.length, 1);
	dropped = dropNode(document, { id: b.id }, { targetId: empty.id, after: true });
	document = dropped!.document;
	assert.equal((findNode(document, b.id) as { groups: unknown[] }).groups.length, 0);

	// A new element can be put inside a group by choosing it with `into`
	dropped = dropNode(document, { element: 'badge' }, { targetId: empty.id, after: true, into: true });
	assert.equal((findNode(dropped!.document, dropped!.id) as { groups: unknown[] }).groups.length, 1);

	// Groups go two deep, not three, and never into themselves
	dropped = dropNode(document, { element: 'group' }, { targetId: empty.id, after: true, into: true });
	document = dropped!.document;
	const second = dropped!.id;
	dropped = dropNode(document, { element: 'group' }, { targetId: second, after: true, into: true });
	assert.equal(dropped, null);
	assert.equal(dropNode(document, { id: empty.id }, { targetId: second, after: true, into: true }), null);
	assert.ok(editList(document, empty.id, (list) => list));
});

test('a group holds elements, keeps its layout, and is shown with them', async () => {
	const inner = group('row', [element('badge', { text: 'One' }), element('badge', { text: 'Two' })], { spacing: 'lg', justify: 'center', itemsAlign: 'top' });
	const page = await save(await create('Grup'), section(element('badge', { text: 'Above' }), inner));
	const saved = page.document.sections[0].columns[0].elements[1];
	assert.equal(saved.type, 'group');
	assert.deepEqual((saved.content as { flow: string; spacing: string; justify: string }).spacing, 'lg');
	assert.equal((saved.content as { elements: unknown[] }).elements.length, 2);

	const html = renderToStaticMarkup(h(PageRenderer, { document: page.document }));
	assert.match(html, /@5xl:flex-row[^"]*@5xl:items-start[^"]*@5xl:gap-8[^"]*@5xl:justify-center/);
	assert.ok(html.indexOf('One') < html.indexOf('Two'));
});

test('text inside a group is cleaned on save, and a form inside one is still found', async () => {
	const inner = group('stack', [element('text', { html: '<p onclick="x()">Hi</p><script>alert(1)</script>' })]);
	const page = await save(await create('Grup bersih'), section(inner));
	const text = (page.document.sections[0].columns[0].elements[0].content as { elements: { content: { html: string } }[] }).elements[0].content.html;
	assert.doesNotMatch(text, /onclick|script/);
	assert.match(text, /Hi/);
});

test('groups nest two deep at most, and refuse unknown layouts', async () => {
	const deep = (levels: number): object => (levels === 0 ? element('badge', { text: 'Core' }) : group('stack', [deep(levels - 1)]));
	const ok2 = await save(await create('Dua tingkat'), section(deep(2)));
	assert.equal(ok2.document.sections[0].columns[0].elements[0].type, 'group');

	const page = await create('Tiga tingkat');
	for (const bad of [deep(3), group('grid', []), group('row', [], { spacing: 'huge' }), group('row', [], { justify: 'evenly' }), group('row', [], { wrap: 'no' }), group('row', [], { itemsAlign: 'baseline' })]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(bad)] } }, 400, /Validation failed/);
	}
});

test('a row can differ per screen, and what a screen leaves out comes from the larger one', async () => {
	const settings = { flow: 'row', spacing: 'lg', justify: 'center', tablet: { spacing: 'sm' }, mobile: { flow: 'stack' } };
	assert.deepEqual(flowFor(settings as never, 'desktop'), { flow: 'row', spacing: 'lg', justify: 'center', itemsAlign: undefined, wrap: undefined });
	assert.equal(flowFor(settings as never, 'tablet').spacing, 'sm');
	assert.equal(flowFor(settings as never, 'tablet').flow, 'row');
	assert.equal(flowFor(settings as never, 'mobile').flow, 'stack');
	assert.equal(flowFor(settings as never, 'mobile').spacing, 'sm');

	// Mobile is a stack, so only tablet and desktop get row classes, each on its own screen
	const classes = flowClasses(settings as never);
	assert.match(classes, /@2xl:@max-5xl:flex-row/);
	assert.match(classes, /@2xl:@max-5xl:gap-2/);
	assert.match(classes, /@5xl:gap-8/);
	assert.doesNotMatch(classes, /@max-2xl/);

	// Setting a value for a screen leaves the larger one alone, and Reset takes the screen back
	const tablet = setFlowFor({ flow: 'row' } as never, 'tablet', { flow: 'stack' });
	assert.deepEqual(tablet, { flow: 'row', tablet: { flow: 'stack' } });
	assert.ok(hasFlowOverride(tablet, 'tablet'));
	assert.deepEqual(clearFlowFor(tablet, 'tablet'), { flow: 'row' });
	assert.equal(hasFlowOverride(tablet, 'mobile'), false);

	// Saved on a column and on a group; unknown values are refused
	const column = section(element('badge', { text: 'One' }), group('row', [element('badge', { text: 'Two' })], { mobile: { flow: 'stack' }, tablet: { justify: 'right' } }));
	column.columns[0] = { ...column.columns[0], settings } as (typeof column.columns)[0];
	const page = await save(await create('Per layar'), column);
	assert.deepEqual(page.document.sections[0].columns[0].settings, settings);
	const inner = page.document.sections[0].columns[0].elements[1].content as { mobile: unknown; tablet: unknown };
	assert.deepEqual(inner.mobile, { flow: 'stack' });
	for (const bad of [{ mobile: { flow: 'grid' } }, { tablet: { spacing: 'huge' } }]) {
		const invalid = section(element('badge', { text: 'x' }));
		invalid.columns[0] = { ...invalid.columns[0], settings: bad } as (typeof invalid.columns)[0];
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [invalid] } }, 400, /Validation failed/);
	}
});

test('a column can lay its elements in a row, and refuses unknown values', async () => {
	const settings = { flow: 'row', spacing: 'lg', justify: 'center', itemsAlign: 'bottom' };
	const row = section(element('badge', { text: 'One' }), element('badge', { text: 'Two' }));
	row.columns[0] = { ...row.columns[0], settings } as (typeof row.columns)[0];
	const page = await save(await create('Elemen sebaris'), row);
	assert.deepEqual(page.document.sections[0].columns[0].settings, settings);

	// A row set on desktop stays a row on the smaller screens too, each with its own classes
	assert.match(flowClasses(settings as never), /@5xl:flex-row.*@5xl:items-end.*@5xl:gap-8.*@5xl:justify-center/);
	assert.match(flowClasses(settings as never), /@2xl:@max-5xl:flex-row/);
	assert.match(flowClasses(settings as never), /@max-2xl:flex-row/);
	assert.doesNotMatch(flowClasses(undefined), /flex-row/);
	assert.match(flowClasses({ flow: 'row' }), /@5xl:items-center/);
	assert.match(flowClasses({ flow: 'row', itemsAlign: 'stretch' }), /@5xl:items-stretch/);
	assert.match(flowClasses(undefined), /flex-col/);

	for (const bad of [{ flow: 'grid' }, { spacing: 'huge' }, { wrap: 'no' }, { justify: 'middle' }, { itemsAlign: 'baseline' }]) {
		const invalid = section(element('badge', { text: 'x' }));
		invalid.columns[0] = { ...invalid.columns[0], settings: bad } as (typeof invalid.columns)[0];
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [invalid] } }, 400, /Validation failed/);
	}
});

test('a column keeps the settings of its box, and a column without them stays valid', async () => {
	const settings = { background: 'card', border: 'thin', radius: 'lg', shadow: 'md', padding: 'md', align: 'center', animation: 'up', hideOn: ['tablet'], image: '/uploads/card.jpg', focus: 'top', overlay: 'bright', minHeight: 'md' };
	const boxed = section(element('paragraph', { text: 'In a box' }));
	boxed.columns[0] = { ...boxed.columns[0], settings } as (typeof boxed.columns)[0];
	const page = await save(await create('Gaya kolom'), boxed, heading('Plain'));

	assert.deepEqual(page.document.sections[0].columns[0].settings, settings);
	assert.equal(page.document.sections[1].columns[0].settings, undefined);

	// Every shaped corner is kept as written
	let latest = page;
	for (const radius of ['leaf-a', 'leaf-b', 'arch', 'pill']) {
		const shaped = section(element('paragraph', { text: radius }));
		shaped.columns[0] = { ...shaped.columns[0], settings: { radius } } as (typeof shaped.columns)[0];
		latest = await save(latest, shaped);
		assert.equal(latest.document.sections[0].columns[0].settings?.radius, radius);
	}

	for (const bad of [{ ...settings, background: '#fff' }, { ...settings, animation: 'spin' }, { ...settings, hideOn: ['tv'] }, { ...settings, padding: 'xxl' }, { ...settings, image: 'javascript:alert(1)' }, { ...settings, focus: 'middle' }, { ...settings, overlay: 'black' }, { ...settings, minHeight: 'huge' }, { ...settings, radius: 'star' }]) {
		const broken = section(element('paragraph', { text: 'x' }));
		broken.columns[0] = { ...broken.columns[0], settings: bad } as (typeof broken.columns)[0];
		await fails('PUT', `/pages/${latest.id}/document`, { revision: latest.revision, document: { sections: [broken] } }, 400, /Validation failed/);
	}
});

test('a picture keeps each of its shapes, and an unknown shape is refused', async () => {
	const shapes = ['rounded', 'square', 'leaf-left', 'leaf-right', 'arch', 'pill', 'circle', 'hexagon', 'diamond', 'triangle', 'pentagon', 'star'];
	const picture = (shape?: string) => element('image', { url: '/uploads/a.jpg', alt: 'A', caption: '', link: '', ...(shape ? { shape } : {}) });
	const page = await save(await create('Bentuk gambar'), section(...shapes.map(picture), picture()));

	const saved = page.document.sections[0].columns[0].elements.map((item: TPageElement) => (item.content as { shape?: string }).shape);
	assert.deepEqual(saved, [...shapes, undefined]);

	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(picture('heart'))] } }, 400, /Validation failed/);
});

test('an icon keeps its name, link, size, shape and fill, and an unknown size, shape or fill is refused', async () => {
	const icon = (extra: Record<string, unknown> = {}) => element('icon', { name: 'Heart', link: '/contact', ...extra });
	const page = await save(await create('Ikon'), section(icon(), icon({ size: 'xl', shape: 'circle', fill: 'solid' })));

	const [plain, shaped] = page.document.sections[0].columns[0].elements.map((item: TPageElement) => item.content);
	assert.deepEqual(plain, { name: 'Heart', link: '/contact' });
	assert.deepEqual(shaped, { name: 'Heart', link: '/contact', size: 'xl', shape: 'circle', fill: 'solid' });
	// Added from the editor with its default content, so no link is needed to start
	assert.equal(createElement('icon').type, 'icon');

	for (const bad of [{ size: 'huge' }, { shape: 'star' }, { fill: 'gradient' }, { link: 'javascript:alert(1)' }]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(icon(bad))] } }, 400, /Validation failed/);
	}
});

test('an icon inside a text is kept when saved, drawn on the page, and anything else in a span is unwrapped', async () => {
	const html = '<p>Hello <span data-icon="Heart"></span> <strong>world</strong></p><p><span style="color:red" onclick="x()">plain</span><span data-icon="Bad Name!">x</span></p><h2>Title</h2>';
	const page = await save(await create('Ikon di teks'), section(element('text', { html })));

	const saved = (page.document.sections[0].columns[0].elements[0].content as { html: string }).html;
	assert.equal(saved, '<p>Hello <span data-icon="Heart"></span> <strong>world</strong></p><p>plainx</p><h2>Title</h2>');

	// The page draws the icon as an svg in the line, and the rest as it was
	const drawn = renderToStaticMarkup(h(Fragment, null, htmlWithIcons(saved)));
	assert.match(drawn, /<p>Hello <svg[^>]*lucide-heart[^>]*>/);
	assert.match(drawn, /<\/svg> <strong>world<\/strong><\/p><p>plainx<\/p><h2>Title<\/h2>/);
	assert.equal(hasInlineIcons('<p>No icon</p>'), false);
	// Text with markup characters, links and alignment come through unchanged
	const link = renderToStaticMarkup(h(Fragment, null, htmlWithIcons('<p style="text-align: center">1 &lt; 2 &amp; <a href="/a?x=1&amp;y=2" target="_blank">go</a><span data-icon="Star"></span></p>')));
	assert.match(link, /<p style="text-align:center">1 &lt; 2 &amp; <a href="\/a\?x=1&amp;y=2" target="_blank">go<\/a><svg/);
});

test('the "/" menu finds commands by label or keyword, and every word has to match', () => {
	const labels = (query: string) => matching(query).map((item) => item.label);

	assert.equal(labels('').length, 12);
	assert.deepEqual(labels('head'), ['Heading 1', 'Heading 2', 'Heading 3']);
	assert.deepEqual(labels('H2'), ['Heading 2']);
	assert.deepEqual(labels('icon'), ['Icon']);
	// A keyword finds it too, and words in any order
	assert.deepEqual(labels('emoji'), ['Emoji']);
	assert.deepEqual(labels('smiley'), ['Emoji']);
	assert.deepEqual(labels('list bul'), ['Bulleted list']);
	assert.deepEqual(labels('nothing like this'), []);
});

test('icons written into a plain text are kept, drawn in the line, and left out of a contents list', async () => {
	const open = 'Open [[icon:Clock]] daily';
	const badge = element('badge', { text: open });
	const button = element('button', { label: '[[icon:ShoppingBag]]Shop', url: '/shop', variant: 'primary', newTab: false });
	const heading = element('heading', { text: 'Why [[icon:Heart]] us', level: 2 });
	const page = await save(await create('Ikon di teks polos'), section(badge, button, heading, element('table-of-contents', { title: '' })));

	const saved = page.document.sections[0].columns[0].elements.map((item: TPageElement) => item.content);
	assert.equal((saved[0] as { text: string }).text, open);
	assert.equal((saved[1] as { label: string }).label, '[[icon:ShoppingBag]]Shop');

	const html = (item: TPageElement) => renderToStaticMarkup(elementBody(item, { sections: [] }) as ReactElement);
	assert.match(html(badge as TPageElement), /Open <svg[^>]*lucide-clock[^>]*>.*<\/svg> daily/);
	assert.match(html(button as TPageElement), /<a[^>]*><svg[^>]*lucide-shopping-bag[^>]*>.*<\/svg>Shop<\/a>/);
	// A text without marks, and one with a mark that is not an icon name, show as typed
	assert.equal(renderToStaticMarkup(h(Fragment, null, plain('Plain & simple'))), 'Plain &amp; simple');
	assert.equal(renderToStaticMarkup(h(Fragment, null, plain('[[icon:not a name]]'))), '[[icon:not a name]]');

	// A legacy heading is saved as a Text, and its icon mark becomes the icon of a Text
	const converted = page.document.sections[0].columns[0].elements[2] as { type: string; content: { html: string } };
	assert.equal(converted.type, 'text');
	assert.equal(converted.content.html, '<h2>Why <span data-icon="Heart"></span> us</h2>');

	// The contents list links to the heading without its icon
	const toc = renderToStaticMarkup(elementBody(page.document.sections[0].columns[0].elements[3] as TPageElement, page.document) as ReactElement);
	assert.match(toc, /<a href="#h-[^"]+"[^>]*>Why us<\/a>/);
	assert.doesNotMatch(toc, /svg/);
	assert.equal(withoutIcons('Why [[icon:Heart]] us'), 'Why us');
	assert.equal(withoutIcons('No icons'), 'No icons');
});

test('the "/" menu of a plain text only offers an icon or an emoji', () => {
	assert.deepEqual(matching('', 'plain').map((item) => item.label), ['Icon', 'Emoji']);
	assert.deepEqual(matching('head', 'plain'), []);
	assert.equal(matching('', 'all').length, 12);
});

test('the emoji list finds an emoji by any word of its name, has no repeats, and every emoji is a few characters', () => {
	assert.deepEqual(findEmojis('cheese').map((item) => item.char), ['🧀']);
	assert.ok(findEmojis('heart').length >= 8);
	assert.deepEqual(findEmojis('no such thing'), []);
	// A shared word and several words, in any order
	assert.deepEqual(findEmojis('red heart').map((item) => item.char), ['❤️']);
	const all = findEmojis('');
	assert.equal(new Set(all.map((item) => item.char)).size, all.length);
	assert.ok(all.length >= 130);
});

test('a grid section keeps its rows and takes more than 6 columns, and a plain one does not', async () => {
	const tiles = (count: number, rows = 1) => {
		const grid = createSection(Array<number>(count).fill(1));
		grid.columns = grid.columns.map((column) => ({ ...column, settings: { rows } }));
		return grid;
	};
	const mosaic = { ...tiles(8, 2), settings: { background: 'none', padding: 'md', width: 'contained', layout: 'grid', rowHeight: 'lg', gap: 'sm' } } as ReturnType<typeof createSection>;
	const page = await save(await create('Mosaik'), mosaic);

	assert.deepEqual(page.document.sections[0].settings, mosaic.settings);
	assert.equal(page.document.sections[0].columns.length, 8);
	assert.deepEqual(page.document.sections[0].columns[0].settings, { rows: 2 });

	// Without the grid, the 7th column is refused; with it, the 12th is the last
	const plain = { ...tiles(7), settings: { ...mosaic.settings, layout: 'columns' } };
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [plain] } }, 400, /Validation failed/);
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...tiles(13), settings: mosaic.settings }] } }, 400, /Validation failed/);

	for (const bad of [{ layout: 'masonry' }, { rowHeight: 'huge' }, { gap: 'wide' }]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...mosaic, settings: { ...mosaic.settings, ...bad } }] } }, 400, /Validation failed/);
	}
	for (const rows of [0, 7, 1.5]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...mosaic, columns: [{ ...mosaic.columns[0], settings: { rows } }] }] } }, 400, /Validation failed/);
	}

	// The editor stops adding at the same limits
	let document = { sections: [createSection(6)] };
	assert.equal(addColumn(document, document.sections[0].id).sections[0].columns.length, 6);
	document = { sections: [{ ...createSection(6), settings: { ...mosaic.settings } }] } as typeof document;
	assert.equal(addColumn(document, document.sections[0].id).sections[0].columns.length, 7);
});

test('a section keeps its picture, size and edges, and refuses unsafe or unknown values', async () => {
	const extra = { image: '/uploads/hero.jpg', overlay: 'bright', focus: 'bottom', minHeight: 'lg', align: 'center', borderTop: 'thin', borderBottom: 'thick', animation: 'fade', hideOn: ['mobile'] };
	const banded = section(element('paragraph', { text: 'On a picture' }));
	banded.settings = { ...banded.settings, ...extra } as typeof banded.settings;
	const page = await save(await create('Gaya section'), banded, heading('Plain'));

	assert.deepEqual(page.document.sections[0].settings, { ...banded.settings });
	assert.equal(page.document.sections[1].settings.image, undefined);

	for (const bad of [{ image: 'javascript:alert(1)' }, { image: '//evil.test/a.jpg' }, { overlay: 'black' }, { focus: 'middle' }, { minHeight: 'huge' }, { animation: 'spin' }, { hideOn: ['tv'] }]) {
		const broken = section(element('paragraph', { text: 'x' }));
		broken.settings = { ...broken.settings, ...bad } as typeof broken.settings;
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [broken] } }, 400, /Validation failed/);
	}
});

test('the credit of a stock photo is kept, shown with links to the photographer and the service, and refused when unsafe', async () => {
	const credit = { name: 'Ada Lake', url: 'https://unsplash.com/@ada?utm_source=modyard&utm_medium=referral' };
	const banded = section(element('paragraph', { text: 'On a photo' }));
	banded.settings = { ...banded.settings, image: 'https://images.unsplash.com/abc?ixid=1', imageCredit: credit } as typeof banded.settings;
	banded.columns[0] = { ...banded.columns[0], settings: { image: 'https://images.unsplash.com/def?ixid=2', imageCredit: credit } } as (typeof banded.columns)[0];
	const page = await save(await create('Kredit foto'), banded);

	assert.deepEqual(page.document.sections[0].settings.imageCredit, credit);
	assert.deepEqual(page.document.sections[0].columns[0].settings?.imageCredit, credit);

	const html = renderToStaticMarkup(h(PageRenderer, { document: page.document }));
	assert.equal((html.match(/Photo by/g) ?? []).length, 2);
	assert.ok(html.includes('href="https://unsplash.com/@ada?utm_source=modyard&amp;utm_medium=referral"') && html.includes('>Ada Lake</a>'));
	assert.ok(html.includes('href="https://unsplash.com/?utm_source=modyard&amp;utm_medium=referral"'));

	// A credit without a picture to belong to is not drawn
	const bare = section(element('paragraph', { text: 'x' }));
	bare.settings = { ...bare.settings, imageCredit: credit } as typeof bare.settings;
	assert.equal(renderToStaticMarkup(h(PageRenderer, { document: { sections: [bare] } as TPageDocument })).includes('Photo by'), false);

	for (const bad of [{ name: 'Ada', url: 'javascript:alert(1)' }, { name: 'Ada', url: '//evil.test' }, { name: '', url: credit.url }, { name: 'Ada', url: '' }]) {
		const broken = section(element('paragraph', { text: 'x' }));
		broken.settings = { ...broken.settings, image: '/uploads/a.jpg', imageCredit: bad } as typeof broken.settings;
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [broken] } }, 400, /Validation failed/);
	}
});

test('items are added after another and taken out on the canvas, and the last one stays', () => {
	const list = { ...createElement('list'), content: { items: ['a', 'b'], ordered: false } } as Extract<TPageElement, { type: 'list' }>;
	const added = changeItems(list, { kind: 'add', after: 0 }) as typeof list;
	assert.deepEqual(added.content.items, ['a', '', 'b']);
	assert.deepEqual((changeItems(added, { kind: 'remove', index: 1 }) as typeof list).content.items, ['a', 'b']);

	// A new item has the shape of the one it follows, with texts cleared and other values kept
	const grid = createElement('card-grid') as Extract<TPageElement, { type: 'card-grid' }>;
	const full = { ...grid, content: { ...grid.content, items: [{ imageUrl: '/a.png', title: 'One', text: 'x', linkUrl: '/x', linkLabel: 'Go' }] } };
	const next = changeItems(full, { kind: 'add', after: 0 }) as typeof grid;
	assert.deepEqual(next.content.items[1], { imageUrl: '', title: '', text: '', linkUrl: '', linkLabel: '' });
	assert.equal(pageDocumentSchema.safeParse({ sections: [{ id: 's', settings: { background: 'none', padding: 'md', width: 'contained' }, columns: [{ id: 'c', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [next] }] }] }).success, true);

	// The last item cannot be removed; the limit and unknown positions change nothing
	const single = { ...list, content: { items: ['only'], ordered: false } };
	assert.equal(changeItems(single, { kind: 'remove', index: 0 }), single);
	assert.equal(changeItems(added, { kind: 'remove', index: 9 }), added);
	const many = { ...list, content: { items: Array.from({ length: MAX_ITEMS }, () => 'x'), ordered: false } };
	assert.equal(changeItems(many, { kind: 'add', after: 0 }), many);

	// Other elements are left alone
	const heading = createElement('heading');
	assert.equal(changeItems(heading, { kind: 'add', after: 0 }), heading);
	for (const type of ['accordion', 'tabs', 'pricing-table', 'info-grid', 'pipeline', 'testimonials'] as const) {
		const element = createElement(type);
		const count = (element.content as { items: unknown[] }).items.length;
		assert.equal((changeItems(element, { kind: 'add', after: count - 1 }).content as { items: unknown[] }).items.length, count + 1);
	}
});

test('milestones get items added and removed like elements, and other blocks are left alone', () => {
	const block = createBlockSection('milestones').block as Extract<NonNullable<ReturnType<typeof createBlockSection>['block']>, { type: 'milestones' }>;
	const added = changeBlockItems(block, { kind: 'add', after: 0 }) as typeof block;
	assert.deepEqual(added.items.map((item) => item.title), ['Milestone', '']);
	assert.equal(added.items[1].period, '');
	assert.equal((changeBlockItems(added, { kind: 'remove', index: 1 }) as typeof block).items.length, 1);
	assert.equal(changeBlockItems(block, { kind: 'remove', index: 0 }), block);

	const hero = createBlockSection('hero').block!;
	assert.equal(changeBlockItems(hero, { kind: 'add', after: 0 }), hero);
});

test('a column border is moved in parts of 12 and the line keeps its total', () => {
	const section = createSection([4, 4, 4]);
	const [first, second, third] = section.columns;
	const document: TPageDocument = { sections: [section] };
	const widths = (doc: TPageDocument, device: 'desktop' | 'tablet' | 'mobile' = 'desktop') => doc.sections[0].columns.map((column) => column.width[device]);

	assert.equal(neighbourColumn(section, first.id, 'desktop')?.id, second.id);
	assert.equal(neighbourColumn(section, third.id, 'desktop'), null);
	assert.deepEqual(widths(resizeColumn(document, first.id, 'desktop', 6)), [6, 2, 4]);
	// Neither column goes under one part, and nothing changes when the width stays
	assert.deepEqual(widths(resizeColumn(document, first.id, 'desktop', 11)), [7, 1, 4]);
	assert.deepEqual(widths(resizeColumn(document, first.id, 'desktop', 0)), [1, 7, 4]);
	assert.equal(resizeColumn(document, first.id, 'desktop', 4), document);
	// Only the screen that is shown changes
	const moved = resizeColumn(document, second.id, 'desktop', 6);
	assert.deepEqual(widths(moved), [4, 6, 2]);
	assert.deepEqual(widths(moved, 'tablet'), widths(document, 'tablet'));
	assert.equal(pageDocumentSchema.safeParse(moved).success, true);

	// Where a column wraps to the next line it has no neighbour on its line: on a phone each of these is alone
	assert.equal(neighbourColumn(section, first.id, 'mobile'), null);
	assert.equal(resizeColumn(document, first.id, 'mobile', 6), document);
	// A grid section and a block place their columns themselves
	const grid = { ...section, settings: { ...section.settings, layout: 'grid' as const } };
	assert.equal(neighbourColumn(grid, first.id, 'desktop'), null);
	assert.equal(neighbourColumn(createBlockSection('hero'), first.id, 'desktop'), null);
	assert.equal(resizeColumn(document, 'missing', 'desktop', 6), document);
});

test('a shape along the edge of a section is drawn in the colour of the section next to it', () => {
	const make = (background: 'none' | 'muted' | 'primary' | 'dark', settings: object = {}) => {
		const section = createSection(1);
		section.settings = { ...section.settings, background, ...settings };

		return section;
	};
	const html = (sections: ReturnType<typeof make>[]) => renderToStaticMarkup(h(PageRenderer, { document: { sections } }));

	// The bottom shape takes the colour of the section below it, the top one of the section above it
	const middle = make('muted', { dividerTop: { shape: 'wave' }, dividerBottom: { shape: 'tilt', height: 'lg', flip: true } });
	const page = html([make('dark'), middle, make('primary')]);
	assert.match(page, /<svg[^>]*fill-foreground[^>]*top-0[^>]*>/);
	assert.match(page, /<svg[^>]*fill-primary[^>]*bottom-0[^>]*-scale-x-100[^>]*>/);
	assert.equal((page.match(/<svg/g) ?? []).length, 2);
	// Nothing is drawn without a shape, and the first and last section lead into the page itself
	assert.equal(html([make('muted')]).includes('<svg'), false);
	assert.match(html([make('muted', { dividerTop: { shape: 'arch' }, dividerBottom: { shape: 'arch' } })]), /fill-background/);
	// A section with a picture has no one colour, so its neighbour's shape takes the page's
	assert.match(html([make('muted', { dividerBottom: { shape: 'wave' } }), make('dark', { image: '/demo/mosaic-1.svg' })]), /fill-background/);
	// A section with little space of its own makes room for the shape
	assert.match(html([make('none', { padding: 'sm', dividerBottom: { shape: 'wave' } })]), /pb-12/);
	assert.equal(html([make('none', { padding: 'lg', dividerBottom: { shape: 'wave' } })]).includes('pb-12'), false);

	// Saved sections stay valid, and an unknown shape is turned down
	const valid = { sections: [middle] };
	assert.equal(pageDocumentSchema.safeParse(valid).success, true);
	assert.equal(pageDocumentSchema.safeParse({ sections: [{ ...middle, settings: { ...middle.settings, dividerTop: { shape: 'spiral' } } }] }).success, false);
	assert.equal(pageDocumentSchema.safeParse({ sections: [make('none')] }).success, true);
});

test('social icons, counter, alert and progress bar are stored as text and numbers, checked on the server, and drawn by us', () => {
	const page = (element: TPageElement) => ({ sections: [{ ...createSection(1), columns: [{ ...createSection(1).columns[0], elements: [element] }] }] });
	const valid = (element: TPageElement) => pageDocumentSchema.safeParse(page(element)).success;
	const html = (element: TPageElement) => renderToStaticMarkup(h(PageRenderer, { document: page(element) }));
	const edit = <T extends TElementType>(type: T, content: Partial<Extract<TPageElement, { type: T }>['content']>) => {
		const element = createElement(type) as Extract<TPageElement, { type: T }>;

		return { ...element, content: { ...element.content, ...content } } as TPageElement;
	};

	// What a new one starts as is valid
	for (const type of ['social', 'counter', 'alert', 'progress'] as const) assert.equal(valid(createElement(type)), true, type);

	// Out of range, unknown and unsafe values are turned down
	assert.equal(valid(edit('counter', { value: -1 })), false);
	assert.equal(valid(edit('counter', { value: 1.5 })), false);
	assert.equal(valid(edit('counter', { value: 2_000_000_000 })), false);
	assert.equal(valid(edit('progress', { value: 101 })), false);
	assert.equal(valid(edit('alert', { variant: 'loud' as never })), false);
	assert.equal(valid(edit('social', { items: [{ network: 'myspace' as never, url: '' }] })), false);
	assert.equal(valid(edit('social', { items: [{ network: 'facebook', url: 'javascript:alert(1)' }] })), false);
	assert.equal(valid(edit('social', { items: Array.from({ length: 13 }, () => ({ network: 'x' as const, url: '' })) })), false);
	assert.equal(valid(edit('social', { items: [{ network: 'email', url: 'mailto:hello@example.com' }] })), true);

	// Social icons: only those with an address, an outside one opens safely, and each is named for people who cannot see it
	const social = html(edit('social', { items: [{ network: 'facebook', url: 'https://facebook.com/x' }, { network: 'instagram', url: '' }, { network: 'email', url: 'mailto:a@b.co' }] }));
	assert.match(social, /<a href="https:\/\/facebook.com\/x" aria-label="Facebook" target="_blank" rel="noopener noreferrer"/);
	assert.match(social, /<a href="mailto:a@b.co" aria-label="Email">/);
	assert.equal(social.includes('Instagram'), false);
	assert.equal(html(edit('social', { items: [{ network: 'x', url: '' }] })).includes('<ul'), false);

	// Counter: the final number is in the markup, with its sign before and after
	assert.match(html(edit('counter', { value: 12500, prefix: '$', suffix: '+', label: 'Sold' })), /\$.*12,500.*\+/);
	// Alert: its colours are theme tokens, and an empty one is not drawn
	assert.match(html(edit('alert', { variant: 'danger', title: 'Careful', text: 'Wet floor' })), /role="note"[^>]*border-destructive\/30 bg-destructive\/10/);
	assert.equal(html(edit('alert', { title: '', text: '' })).includes('role="note"'), false);
	// Progress bar: readable by assistive tools, and the length follows the number
	const bar = html(edit('progress', { label: 'Design', value: 65, showValue: true }));
	assert.match(bar, /role="progressbar"[^>]*aria-valuenow="65"/);
	assert.match(bar, /width:65%/);
	assert.match(bar, /65%/);
});

test('a text typed on the canvas is set by its path in the content, and nothing else changes', () => {
	const make = <T extends TElementType>(type: T, content: Extract<TPageElement, { type: T }>['content']) => ({ id: type, type, settings: { align: 'left' }, content }) as Extract<TPageElement, { type: T }>;

	const button = make('button', { label: 'Go', url: '/x', variant: 'primary', newTab: false });
	assert.deepEqual((setContentText(button, 'label', 'Start') as typeof button).content, { label: 'Start', url: '/x', variant: 'primary', newTab: false });

	const list = make('list', { items: ['a', 'b', 'c'], ordered: false });
	assert.deepEqual((setContentText(list, 'items.1', 'B') as typeof list).content.items, ['a', 'B', 'c']);

	const card = (title: string) => ({ imageUrl: '', title, text: '', linkUrl: '', linkLabel: '' });
	const cards = make('card-grid', { columns: 2, items: [card('One'), card('Two')] });
	const edited = setContentText(cards, 'items.1.title', 'Second') as typeof cards;
	assert.deepEqual(edited.content.items.map((item) => item.title), ['One', 'Second']);
	assert.equal(cards.content.items[1].title, 'Two'); // the original is not touched

	const table = make('table', { rows: [['H1', 'H2'], ['a', 'b']], header: true, caption: '' });
	assert.deepEqual((setContentText(table, 'rows.1.0', 'A') as typeof table).content.rows, [['H1', 'H2'], ['A', 'b']]);

	// A path that leads nowhere, or to something that is not a text, leaves the element as it was
	for (const path of ['nothing', 'items.9', 'items.x', 'ordered', 'items']) assert.deepEqual(setContentText(list, path, 'x'), list);
	assert.deepEqual(setContentText(button, 'newTab', 'x'), button);
});

test('a text typed in a block is set by its path in the block, and nothing else changes', () => {
	const hero = createBlockSection('hero').block as Extract<NonNullable<ReturnType<typeof createBlockSection>['block']>, { type: 'hero' }>;
	const edited = setBlockText(hero, 'heading', 'Welcome') as typeof hero;
	assert.equal(edited.heading, 'Welcome');
	assert.equal(edited.primaryLabel, hero.primaryLabel);
	assert.notEqual(hero.heading, 'Welcome'); // the original is not touched

	const slides = createBlockSection('carousel').block as Extract<NonNullable<ReturnType<typeof createBlockSection>['block']>, { type: 'carousel' }>;
	const second = setBlockText({ ...slides, items: [...slides.items, { ...slides.items[0], title: 'Second' }] }, 'items.1.title', 'Changed') as typeof slides;
	assert.deepEqual(second.items.map((item) => item.title), [slides.items[0].title, 'Changed']);

	// Something that is not a text is left alone
	assert.deepEqual(setBlockText(hero, 'minHeight', 'x'), hero);
	assert.deepEqual(setBlockText(slides, 'showArrows', 'x'), slides);
});

test('every section template is a valid section with its own ids each time', () => {
	const categories = TEMPLATE_CATEGORIES.map(([id]) => id);
	assert.equal(new Set(SECTION_TEMPLATES.map((template) => template.id)).size, SECTION_TEMPLATES.length);

	for (const template of SECTION_TEMPLATES) {
		assert.ok(categories.includes(template.category), template.id);
		const [first, second] = [template.build(), template.build()];
		const parsed = pageDocumentSchema.safeParse({ sections: [first] });
		assert.ok(parsed.success, `${template.id}: ${parsed.error?.issues[0]?.message}`);

		const ids = (section: typeof first) => [section.id, ...section.columns.flatMap((column) => [column.id, ...flattenElements(column.elements).map((element) => element.id)])];
		assert.equal(new Set(ids(first)).size, ids(first).length, `${template.id}: ids repeat inside one section`);
		assert.ok(!ids(first).some((id) => ids(second).includes(id)), `${template.id}: two copies share an id`);
		// What the template shows has to render
		assert.ok(renderToStaticMarkup(h(PageRenderer, { document: { sections: [first] } })).length > 0);
	}
});

test('a template is added after the selected section, or at the end', () => {
	const base: TPageDocument = { sections: [createSection(1), createSection(1)] };
	const middle = insertTemplate(base, 'call-to-action', base.sections[0].id)!;
	assert.equal(middle.document.sections.length, 3);
	assert.equal(middle.document.sections[1].id, middle.id);

	const last = insertTemplate(base, 'mosaic', null)!;
	assert.equal(last.document.sections.at(-1)?.id, last.id);
	assert.equal(insertTemplate(base, 'nothing', null), null);
	// The page the template went into is untouched
	assert.equal(base.sections.length, 2);
});

test('every shade over a picture has a tile to choose it by', () => {
	assert.deepEqual(OVERLAY_TILES.map((tile) => tile.value), [...IMAGE_OVERLAYS]);
});

test('every page template is made of section templates and is a valid page', () => {
	const categories = PAGE_TEMPLATE_CATEGORIES.map(([id]) => id);
	assert.equal(new Set(PAGE_TEMPLATES.map((template) => template.id)).size, PAGE_TEMPLATES.length);

	for (const template of PAGE_TEMPLATES) {
		assert.ok(categories.includes(template.category), template.id);
		assert.ok(template.sections.every((id) => findTemplate(id)), `${template.id} names a section template that does not exist`);

		const [first, second] = [buildPageTemplate(template.id), buildPageTemplate(template.id)];
		assert.equal(first.sections.length, template.sections.length);
		const parsed = pageDocumentSchema.safeParse(first);
		assert.ok(parsed.success, `${template.id}: ${parsed.error?.issues[0]?.message}`);

		const ids = (document: TPageDocument) => document.sections.flatMap((section) => [section.id, ...section.columns.flatMap((column) => [column.id, ...flattenElements(column.elements).map((element) => element.id)])]);
		assert.equal(new Set(ids(first)).size, ids(first).length, `${template.id}: ids repeat inside one page`);
		assert.ok(!ids(first).some((id) => ids(second).includes(id)), `${template.id}: two copies share an id`);
		assert.ok(renderToStaticMarkup(h(PageRenderer, { document: first })).length > 0);
	}

	assert.deepEqual(buildPageTemplate('nothing'), { sections: [] });
	assert.equal(findPageTemplate('nothing'), undefined);
});

test('a page can be created from a document, which is cleaned like any saved one', async () => {
	const start = buildPageTemplate('page-contact');
	const dirty = { sections: [section(element('text', { html: '<p onclick="x()">Hello</p><script>alert(1)</script>' })), ...start.sections] } as TPageDocument;

	const page = await ok('POST', '/pages', { title: 'From a template', locale: 'en', is_home: false, document: dirty });
	const stored = await ok('GET', `/pages/${page.id}`);
	assert.equal(stored.document.sections.length, start.sections.length + 1);
	assert.doesNotMatch(JSON.stringify(stored.document), /script|onclick/);
	assert.match(JSON.stringify(stored.document), /Hello/);

	// Without a document the page is empty, as before
	const blank = await ok('POST', '/pages', { title: 'Blank one', locale: 'en', is_home: false });
	assert.deepEqual((await ok('GET', `/pages/${blank.id}`)).document, { sections: [] });

	// A document that is not a page is refused
	await fails('POST', '/pages', { title: 'Broken', locale: 'en', is_home: false, document: { sections: [{ id: 'x' }] } }, 400, /./);
});

test('a row can spread over the width, take a wider or no gap, and stay on one line', async () => {
	const inner = group('row', [element('badge', { text: 'Logo' }), element('badge', { text: 'Buy' })], { spacing: 'none', justify: 'between', wrap: false, tablet: { spacing: 'xl', justify: 'around', wrap: true } });
	const page = await save(await create('Baris lebar'), section(inner));
	const saved = page.document.sections[0].columns[0].elements[0].content as { spacing: string; justify: string; wrap: boolean; tablet: { wrap: boolean } };
	assert.deepEqual([saved.spacing, saved.justify, saved.wrap, saved.tablet.wrap], ['none', 'between', false, true]);

	const html = renderToStaticMarkup(h(PageRenderer, { document: page.document }));
	// Desktop packs nothing and never wraps; tablet spreads the elements around with a huge gap and wraps
	assert.match(html, /@5xl:flex-nowrap/);
	assert.match(html, /@5xl:gap-0/);
	assert.match(html, /@5xl:justify-between/);
	assert.match(html, /@2xl:@max-5xl:flex-wrap/);
	assert.match(html, /@2xl:@max-5xl:gap-12/);
	assert.match(html, /@2xl:@max-5xl:justify-around/);
	assert.doesNotMatch(html, /@5xl:flex-wrap/);

	// A row that says nothing about it still wraps and keeps the middle gap, as rows saved before did
	const plain = flowClasses({ flow: 'row' });
	assert.match(plain, /@5xl:flex-wrap/);
	assert.match(plain, /@5xl:gap-4/);
	assert.doesNotMatch(plain, /nowrap/);
});

test('an element can be as small as its content, only where that makes sense, and a row keeps deciding where it sits', async () => {
	const fit = (type: string, content: object, align = 'left') => ({ ...element(type, content), settings: { align, width: 'fit' } });
	const page = await save(
		await create('Pas isi'),
		section(
			fit('badge', { text: 'New' }),
			fit('button', { label: 'Go', url: '', variant: 'primary', newTab: false }, 'center'),
			fit('quote', { text: 'Said', author: '' }, 'right'),
			fit('image', { url: '/demo/a.svg', alt: 'a', caption: '', link: '' }),
		),
	);
	assert.deepEqual(page.document.sections[0].columns[0].elements.map((item: TPageElement) => item.settings.width), ['fit', 'fit', 'fit', 'fit'], 'the choice is saved as it was made');

	const html = renderToStaticMarkup(h(PageRenderer, { document: page.document }));
	assert.match(html, /w-fit max-w-full mr-auto/, 'aligned to the left');
	assert.match(html, /w-fit max-w-full mx-auto/, 'aligned to the middle');
	assert.match(html, /w-fit max-w-full ml-auto/, 'aligned to the right');
	assert.equal(html.match(/w-fit/g)?.length, 3, 'a picture is as wide as its column whatever it says');

	// Not chosen, nothing changes: the width of the column, as before
	const old = await save(await create('Tanpa pas isi'), section(element('badge', { text: 'Old' })));
	const plain = renderToStaticMarkup(h(PageRenderer, { document: old.document }));
	assert.doesNotMatch(plain, /w-fit/);

	// In a row the box leaves the sides to the row, on every screen
	const row = flowClasses({ flow: 'row' });
	assert.match(row, /@5xl:\[&>\[data-width=fit\]\]:mx-0/);
	assert.match(row, /@5xl:\[&>\[data-width=full\]\]:basis-full/);
	const stack = renderToStaticMarkup(h(PageRenderer, { document: page.document }));
	assert.match(stack, /data-width="fit"/);

	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section({ ...element('badge', { text: 'x' }), settings: { align: 'left', width: 'tight' } })] } }, 400, /Validation failed/);

	// Small things start out fit when they are added; running text and pictures keep the width of the column
	for (const type of ['badge', 'button', 'icon', 'quote'] as const) assert.equal(createElement(type).settings.width, 'fit', type);
	for (const type of ['text', 'image', 'form', 'table', 'video'] as const) assert.equal(createElement(type).settings.width, undefined, type);
});

test('a section can be narrow or stretch its columns, and a picture can fill its column', async () => {
	const settings = (extra: object) => ({ background: 'none', padding: 'md', width: 'contained', ...extra });
	const photo = (extra: object = {}) => element('image', { url: '/demo/a.svg', alt: 'a', caption: '', link: '', ...extra });
	const withSettings = (extra: object, ...elements: unknown[]) => ({ ...section(...elements), settings: settings(extra) });

	const page = await save(
		await create('Pengaturan kecil'),
		withSettings({ width: 'narrow' }, element('badge', { text: 'Narrow' })),
		withSettings({ minHeight: 'lg', align: 'stretch' }, photo({ fill: true })),
		withSettings({ align: 'stretch' }, element('badge', { text: 'Short' })),
		withSettings({ minHeight: 'lg', align: 'stretch', layout: 'grid' }, element('badge', { text: 'Grid' })),
		withSettings({}, photo({ shape: 'circle' })),
	);
	const saved = page.document.sections as TPageDocument['sections'];
	assert.deepEqual([saved[0].settings.width, saved[1].settings.align, (saved[1].columns[0].elements[0].content as { fill: boolean }).fill], ['narrow', 'stretch', true]);

	const html = renderToStaticMarkup(h(PageRenderer, { document: page.document }));
	const bands = html.split('<section').slice(1);
	assert.match(bands[0], /max-w-3xl/, 'a narrow section is a column of text');
	assert.doesNotMatch(bands[0], /max-w-7xl/);
	assert.match(bands[1], /max-w-7xl/, 'a contained one keeps its width');

	// The row grows with the section only where the section is taller than its content, and not in a grid
	assert.match(bands[1], /grid-cols-12[^"]*flex-1/);
	assert.doesNotMatch(bands[2], /flex-1/, 'no minimum height, nothing to stretch to');
	assert.doesNotMatch(bands[3], /grid-cols-12[^"]*flex-1/, 'a grid sets its own rows');

	// A filling picture covers the room it is given; one that is not asked to keeps its proportions and shape
	assert.match(bands[1], /min-h-48 flex-1/);
	assert.match(bands[1], /object-cover/);
	assert.doesNotMatch(bands[4], /min-h-48|flex-1/);
	assert.match(bands[4], /aspect-square/);

	const invalid = (extra: object) => fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [withSettings(extra, element('badge', { text: 'x' }))] } }, 400, /Validation failed/);
	await invalid({ width: 'wide' });
	await invalid({ align: 'fill' });
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(photo({ fill: 'yes' }))] } }, 400, /Validation failed/);
});


const drawTable = (content: object) => {
	const body = elementBody({ ...createElement('table'), content } as TPageElement, { sections: [] });

	return body === null ? '' : renderToStaticMarkup(body as ReactElement);
};

test('a table reads its columns: numbers, rich text, links, and a heading row that is only words', async () => {
	const columns = [{ type: 'number' }, { type: 'rich-text' }, { type: 'action', action: 'link', label: 'Visit' }];
	const content = { header: true, caption: '', columns, rows: [['#', 'Plan', 'Site'], ['', '<p>Basic<script>alert(1)</script></p>', 'https://example.test'], ['', 'Pro', 'javascript:alert(1)']] };

	// What is saved: script is stripped, an unsafe link is dropped, the heading row is left as typed
	const page = await create('Tabel kolom');
	const saved = await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ id: 's1', settings: { background: 'none', padding: 'md', width: 'contained' }, columns: [{ id: 'c1', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [{ id: 'e1', type: 'table', settings: { align: 'left' }, content }] }] }] } });
	const [cleaned] = saved.document.sections[0].columns[0].elements;
	assert.deepEqual(cleaned.content.rows[0], ['#', 'Plan', 'Site']);
	assert.ok(!cleaned.content.rows[1][1].includes('script'));
	assert.equal(cleaned.content.rows[1][2], 'https://example.test');
	assert.equal(cleaned.content.rows[2][2], '');

	// What is shown: rows numbered from 1, the link worded by the column
	const html = drawTable(cleaned.content);
	assert.ok(html.includes('>1<') && html.includes('>2<'));
	assert.ok(html.includes('href="https://example.test"') && html.includes('>Visit<'));
});

test('a table without columns looks as it always did', async () => {
	const html = drawTable({ rows: [['A', 'B'], ['1', '2']], header: true, caption: '' });
	assert.ok(html.includes('<th') && html.includes('>1<') && !html.includes('href'));
});

test('a table a visitor can search, sort and page keeps every row in the page and hides the rest', async () => {
	const { arrangeRows } = await import('../elements/table/arrange');
	const rows = [['Pear', '3'], ['Apple', '10'], ['Fig', '2'], ['Plum', '7'], ['Kiwi', '1'], ['Lime', '5'], ['Date', '9']];
	const view = { search: true, sortable: true, pagination: true, pageSize: 5 as const };

	const html = drawTable({ header: true, caption: '', rows: [['Fruit', 'Count'], ...rows], view });
	assert.ok(html.includes('type="search"') && html.includes('Page 1 of 2'));
	// The seventh row is in the page, only hidden, so it can still be read without script
	assert.ok(html.includes('Date') && /<tr hidden="">(?:(?!<\/tr>).)*Date/.test(html));

	// Numbers sort as numbers, words as words, and the search looks at every cell
	const byCount = arrangeRows(rows, [{ type: 'text' }, { type: 'text' }], { query: '', sort: { index: 1, descending: true }, page: 0, size: 5 });
	assert.deepEqual(byCount.ordered.map((row) => row[0]), ['Apple', 'Date', 'Plum', 'Lime', 'Pear', 'Fig', 'Kiwi']);
	assert.deepEqual(arrangeRows(rows, [], { query: 'IM', sort: null, page: 0, size: 5 }).matching.map((row) => row[0]), ['Lime']);
	assert.equal(arrangeRows(rows, [], { query: '', sort: null, page: 9, size: 5 }).current, 1);
});

test('an action column that copies shows a button, and one that links shows the link', async () => {
	const html = drawTable({ header: true, caption: '', columns: [{ type: 'text' }, { type: 'action', action: 'copy', label: 'Copy code' }], rows: [['Code', 'Action'], ['Promo', 'SAVE10']] });
	assert.ok(html.includes('Copy code') && html.includes('<button'));
});

test('the table editor keeps every row as wide as the table when columns are added, moved and removed', async () => {
	const { addColumn, canAddColumn, moveColumn, removeColumn, withColumnChange } = await import('../elements/table/edit');
	const start = { rows: [['Name', 'Code'], ['Promo', 'SAVE10']], columns: [{ type: 'text' as const }, { type: 'action' as const, action: 'copy' as const, label: 'Copy code' }] };

	const added = addColumn(start);
	assert.deepEqual(added.rows, [['Name', 'Code', ''], ['Promo', 'SAVE10', '']]);
	assert.equal(added.columns?.length, 3);

	const moved = moveColumn(added, 1, -1);
	assert.deepEqual(moved.rows[1], ['SAVE10', 'Promo', '']);
	assert.equal(moved.columns?.[0].type, 'action');
	assert.equal(moveColumn(added, 0, -1), added);

	// A table described by its rows only gets columns of plain text; a short row is filled out
	assert.deepEqual(removeColumn({ rows: [['A', 'B'], ['1']] }, 0), { rows: [['B'], ['']], columns: [{ type: 'text' }] });
	assert.equal(removeColumn({ rows: [['A']] }, 0).rows[0].length, 1);
	assert.equal(canAddColumn({ rows: [Array(12).fill('')] }), false);

	// An action column keeps its action only while it is one, and a width of auto is not stored
	assert.deepEqual(withColumnChange(start.columns[1], { type: 'text' }), { type: 'text' });
	assert.deepEqual(withColumnChange({ type: 'text' }, { type: 'action' }), { type: 'action', action: 'link' });
	assert.deepEqual(withColumnChange({ type: 'text', width: 'wide' }, { width: 'auto' }), { type: 'text' });
});

test('a button element holds several buttons, each with a style, and can save a file instead of opening it', async () => {
	const draw = (content: object) => {
		const body = elementBody({ ...createElement('button'), content } as TPageElement, { sections: [] });

		return body === null ? '' : renderToStaticMarkup(body as ReactElement);
	};

	// As before: one button, no file, nothing extra
	const single = draw({ label: 'Go', url: '/a', variant: 'primary', newTab: false });
	assert.ok(single.includes('href="/a"') && !single.includes('download'));

	const several = draw({
		label: 'Buy', url: '/buy', variant: 'primary', newTab: false, size: 'lg', direction: 'stack', gap: 'lg',
		moreButtons: [{ label: 'Brochure', url: '/media/9a0d3b6e-1f2c-4d5e-8a7b-6c5d4e3f2a1b/brochure.pdf', variant: 'link', newTab: false, download: true }, { label: '', url: '/x', variant: 'ghost', newTab: false }],
	});
	assert.ok(several.includes('>Buy<') && several.includes('>Brochure<'));
	assert.ok(several.includes('download=""') && several.includes('underline') && several.includes('flex-col') && several.includes('py-3.5'));
	// A button with no words is left out, as a lone one always was
	assert.equal((several.match(/<a /g) ?? []).length, 2);
	assert.equal(draw({ label: '', url: '', variant: 'primary', newTab: false }), '');

	// The saved page refuses a sixth extra button and a style that does not exist
	const page = await create('Tombol banyak');
	const save = (content: object) => call('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ id: 's1', settings: { background: 'none', padding: 'md', width: 'contained' }, columns: [{ id: 'c1', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [{ id: 'e1', type: 'button', settings: { align: 'left' }, content }] }] }] } });
	const extra = { label: 'B', url: '', variant: 'outline', newTab: false };
	assert.equal((await save({ label: 'A', url: '', variant: 'primary', newTab: false, moreButtons: Array(6).fill(extra) })).status, 400);
	assert.equal((await save({ label: 'A', url: '', variant: 'rainbow', newTab: false })).status, 400);
	assert.ok((await save({ label: 'A', url: '', variant: 'primary', newTab: false, moreButtons: [extra] })).status < 300);
});

test('cards can be features with an icon and a badge, in another shape, with a button, and in a colour of the theme', async () => {
	const draw = (content: object) => {
		const body = elementBody({ ...createElement('card-grid'), content } as TPageElement, { sections: [] });

		return body === null ? '' : renderToStaticMarkup(body as ReactElement);
	};
	const card = { imageUrl: '/a.png', title: 'Fast', text: 'Quick', linkUrl: '/go', linkLabel: 'Go' };

	// As before: a 16:9 picture, a text link, a light line, no icon or badge
	const plainHtml = draw({ columns: 3, items: [{ ...card, icon: 'Star', badge: 'New', tone: 'primary' }] });
	assert.ok(plainHtml.includes('aspect-video') && plainHtml.includes('Go →') && !plainHtml.includes('>New<') && !plainHtml.includes('data-slot="button"'));

	const rich = draw({ columns: 2, variant: 'feature', cardStyle: 'filled', ratio: 'portrait', linkStyle: 'button', items: [{ ...card, icon: 'Star', badge: 'New', tone: 'primary' }, { ...card, tone: 'muted' }, card] });
	assert.ok(rich.includes('>New<') && rich.includes('<svg') && rich.includes('aspect-[4/5]') && rich.includes('data-slot="button"'));
	assert.ok(rich.includes('bg-primary text-primary-foreground') && rich.includes('bg-muted'));
	// A card with no colour of its own keeps the tint of the look; one with a colour is not tinted twice
	assert.equal((rich.match(/bg-current\/5/g) ?? []).length, 1);

	// The saved page refuses a shape or a colour the theme does not have
	const page = await create('Kartu kaya');
	const save = (content: object) => call('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ id: 's1', settings: { background: 'none', padding: 'md', width: 'contained' }, columns: [{ id: 'c1', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [{ id: 'e1', type: 'card-grid', settings: { align: 'left' }, content }] }] }] } });
	assert.equal((await save({ columns: 2, ratio: 'circle', items: [card] })).status, 400);
	assert.equal((await save({ columns: 2, items: [{ ...card, tone: '#ff0000' }] })).status, 400);
	assert.ok((await save({ columns: 2, variant: 'feature', items: [{ ...card, tone: 'muted', icon: 'Star' }] })).status < 300);
});

test('system pages exist for every language as drafts, are kept apart from the pages, and keep their address', async () => {
	const { ensureSystemPages } = await import('../server/system-pages');
	const { db } = await import('@/server/databases/client');
	// Made by the upgrade or the seed in a real site; here they are made on demand, and only once
	await ensureSystemPages();
	assert.equal(await ensureSystemPages(), 0);
	assert.equal(await db.transaction((tx) => ensureSystemPages(tx)), 0);

	const system = await ok('GET', '/pages/system');
	assert.deepEqual(system.map((row: { role: string; locale: string; status: string }) => [row.role, row.locale, row.status]), [['not-found', 'en', 'draft'], ['not-found', 'id', 'draft']]);

	// Not among the pages, the sitemap or what a menu can link to
	const listed = await ok('GET', '/pages?limit=100');
	assert.ok(!listed.some((row: { system_role?: string | null }) => row.system_role));
	const references = await ok('GET', '/menus/references?type=page&locale=id');
	assert.ok(!references.some((row: { url: string }) => row.url.includes('system-not-found')));

	// Its words and look can be written like any page; its address, language and removal cannot be changed
	const [english] = system;
	const edited = await ok('PUT', `/pages/${english.id}`, { title: 'Nothing here' });
	assert.equal(edited.title, 'Nothing here');
	await fails('PUT', `/pages/${english.id}`, { slug: 'oops' }, 400, /keeps its address/);
	await fails('PUT', `/pages/${english.id}`, { locale: 'id' }, 400, /keeps its address/);
	await fails('DELETE', `/pages/${english.id}`, undefined, 400, /cannot be deleted/);
	await fails('POST', `/pages/${english.id}/translations`, { locale: 'id' }, 400, /already has a version/);

	// A real page can still use the words, because the system page has an address that is not for visitors
	const real = await create('Tidak ada');
	assert.equal(real.system_role ?? null, null);
});

test('the published 404 page reaches visitors in their language, and a draft does not', async () => {
	const { ensureSystemPages } = await import('../server/system-pages');
	await ensureSystemPages();
	const system = await ok('GET', '/pages/system');
	const english = system.find((row: { locale: string }) => row.locale === 'en');
	const indonesian = system.find((row: { locale: string }) => row.locale === 'id');

	// While both are drafts the site keeps its built-in 404
	assert.equal(await ok('GET', '/pages/public/system/not-found?locale=en'), null);
	// A system page is never reachable by its own address
	assert.equal((await call('GET', '/pages/public/slug/system-not-found')).status, 404);

	await ok('PUT', `/pages/${english.id}`, { title: 'Lost' });
	await ok('POST', `/pages/${english.id}/publish`);
	assert.equal((await ok('GET', '/pages/public/system/not-found?locale=en')).title, 'Lost');
	// A language without a published version falls back to the one that has
	assert.equal((await ok('GET', '/pages/public/system/not-found?locale=id')).locale, 'en');

	await ok('POST', `/pages/${indonesian.id}/publish`);
	assert.equal((await ok('GET', '/pages/public/system/not-found?locale=id')).locale, 'id');

	// Unpublished again, the built-in page returns
	await ok('POST', `/pages/${english.id}/unpublish`);
	await ok('POST', `/pages/${indonesian.id}/unpublish`);
	assert.equal(await ok('GET', '/pages/public/system/not-found?locale=id'), null);
});

test('a heading takes an icon, highlighted words and a line height; a list takes markers and spacing', () => {
	const draw = (item: TPageElement) => renderToStaticMarkup(elementBody(item, { sections: [] }, undefined, false) as ReactElement);
	const made = (type: TElementType, content: object) => ({ ...createElement(type), content }) as TPageElement;

	// Without the new fields a heading looks as it did
	const plainHeading = draw(made('heading', { text: 'Our work', level: 2 }));
	assert.ok(plainHeading.startsWith('<h2') && !plainHeading.includes('text-primary') && !plainHeading.includes('<svg'));

	const rich = draw(made('heading', { text: 'Our best work', level: 2, highlight: 'best', icon: 'Heart', lineHeight: 'tight' }));
	assert.ok(rich.includes('<span class="text-primary">best</span>') && rich.includes('lucide-heart') && rich.includes('leading-tight'));
	// Words that are not in the heading change nothing
	assert.ok(!draw(made('heading', { text: 'Our work', level: 2, highlight: 'missing' })).includes('<span class="text-primary">'));

	// A list saved before markers existed keeps its look
	assert.ok(draw(made('list', { items: ['a'], ordered: false })).includes('<ul') && draw(made('list', { items: ['a'], ordered: false })).includes('list-disc'));
	assert.ok(draw(made('list', { items: ['a'], ordered: true })).includes('<ol'));
	const roman = draw(made('list', { items: ['a', 'b'], ordered: false, marker: 'roman', spacing: 'loose' }));
	assert.ok(roman.includes('<ol') && roman.includes('list-[lower-roman]') && roman.includes('space-y-3'));
	assert.ok(draw(made('list', { items: ['a'], ordered: true, marker: 'square' })).includes('<ul'));

	// A quote is a line on the left until it is told otherwise
	const quote = (extra: object) => draw(made('quote', { text: 'Said', author: 'Ann', ...extra }));
	assert.ok(quote({}).includes('border-l-4') && quote({}).includes('Ann'));
	assert.ok(quote({ side: 'right' }).includes('border-r-4') && quote({ side: 'right' }).includes('text-right'));
	assert.ok(quote({ variant: 'card', side: 'right' }).includes('rounded-lg') && !quote({ variant: 'card' }).includes('border-l-4'));
	assert.ok(!quote({ hideAuthor: true }).includes('Ann'));

	// The server refuses values outside the lists
	const bad = { ...createSection(1), columns: [{ ...createSection(1).columns[0], elements: [made('list', { items: ['a'], ordered: false, marker: 'star' })] }] };
	assert.ok(pageDocumentSchema.safeParse({ sections: [bad] }).error);
});

test('accordion answers can be formatted, stay clean, and old plain answers still show', async () => {
	const page = await create('Questions');
	const saved = await save(
		page,
		section(element('accordion', { items: [{ title: 'Safe?', text: '', html: '<p onclick="x()">Yes <strong>very</strong></p><script>alert(1)</script>' }, { title: 'Old', text: 'Plain <b>answer</b>' }], mode: 'single', openFirst: true, variant: 'cards' })),
	);
	const [formatted, old] = saved.document.sections[0].columns[0].elements[0].content.items;
	assert.doesNotMatch(formatted.html, /script|onclick/);
	assert.match(formatted.html, /<strong>very<\/strong>/);
	assert.equal(old.html, undefined);

	const draw = (content: object) => renderToStaticMarkup(elementBody({ ...createElement('accordion'), id: 'acc', content } as TPageElement, { sections: [] }, undefined, false) as ReactElement);
	const shown = draw(saved.document.sections[0].columns[0].elements[0].content);
	// One open at a time is the browser's own grouping; the first item starts open
	assert.ok(shown.includes('name="acc"') && /<details[^>]* open=""/.test(shown) && shown.includes('<strong>very</strong>') && shown.includes('rounded-lg border'));
	// A plain answer is escaped, so its markup shows as words
	assert.ok(shown.includes('Plain &lt;b&gt;answer&lt;/b&gt;'));
	// Nothing new set: the first look, many open, none open at the start
	const first = draw({ items: [{ title: 'Q', text: 'A' }] });
	assert.ok(!first.includes('name=') && !first.includes(' open=') && first.includes('divide-y'));

	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [section(element('accordion', { items: [], mode: 'all' }))] } }, 400, /./);
});

test('tabs stay clean, draw the first tab on the server, and refuse too many', async () => {
	const page = await create('Tabbed');
	const saved = await save(page, section(element('tabs', { items: [{ title: 'One', html: '<p onclick="x()">First <strong>tab</strong></p><script>alert(1)</script>' }, { title: 'Two', html: '<p>Second</p>' }], variant: 'underline' })));
	const content = saved.document.sections[0].columns[0].elements[0].content;
	assert.doesNotMatch(content.items[0].html, /script|onclick/);

	const draw = (value: object) => renderToStaticMarkup(elementBody({ ...createElement('tabs'), id: 'tabs', content: value } as TPageElement, { sections: [] }, undefined, false) as ReactElement);
	const shown = draw(content);
	// Both titles are buttons of a tab list, and only the open tab has its content
	assert.ok(shown.includes('role="tablist"') && shown.includes('One') && shown.includes('Two') && shown.includes('<strong>tab</strong>') && !shown.includes('Second'));
	assert.ok(shown.includes('border-b-2'));
	// A tab without a title is not drawn
	assert.ok(!draw({ items: [{ title: '', html: '<p>Hidden</p>' }] }).includes('Hidden'));

	const many = Array.from({ length: 13 }, () => ({ title: 'T', html: '' }));
	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [section(element('tabs', { items: many }))] } }, 400, /./);
});

test('a pricing table keeps its plans, draws the one that stands out, and refuses unsafe links', async () => {
	const page = await create('Prices');
	const plan = { name: 'Pro', price: '$19', period: 'per month', text: 'For teams', features: ['Ten seats', 'Support'], buttonLabel: 'Buy', buttonUrl: '/buy', highlighted: true, badge: 'Popular' };
	const saved = await save(page, section(element('pricing-table', { columns: 2, items: [{ ...plan, name: 'Free', price: 'Free', highlighted: false, badge: '' }, plan] })));
	const content = saved.document.sections[0].columns[0].elements[0].content;
	assert.equal(content.items.length, 2);

	const draw = (value: object) => renderToStaticMarkup(elementBody({ ...createElement('pricing-table'), id: 'price', content: value } as TPageElement, { sections: [] }, undefined, false) as ReactElement);
	const shown = draw(content);
	assert.ok(shown.includes('$19') && shown.includes('Ten seats') && shown.includes('Popular') && shown.includes('href="/buy"') && shown.includes('border-primary'));
	// A plan without a name or price is not drawn, and a plan with no button has none
	assert.ok(!draw({ columns: 1, items: [{ ...plan, name: '', price: '', badge: 'Hidden' }] }).includes('Hidden'));
	assert.ok(!draw({ columns: 1, items: [{ ...plan, buttonLabel: '' }] }).includes('href='));

	// A new plan on the canvas starts empty, without the features or the highlight of the one it follows
	const added = changeItems({ ...createElement('pricing-table'), content } as TPageElement, { kind: 'add', after: 1 });
	const fresh = (added.content as { items: { features: string[]; highlighted?: boolean; name: string }[] }).items[2];
	assert.deepEqual([fresh.name, fresh.features, fresh.highlighted], ['', [], false]);

	const bad = { ...plan, buttonUrl: 'javascript:alert(1)' };
	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [section(element('pricing-table', { columns: 1, items: [bad] }))] } }, 400, /./);
});

test('a logo strip draws its logos with links and grey, and repeats them only when it scrolls', async () => {
	const page = await create('Clients');
	const logos = [{ url: '/media/a.png', alt: 'Alpha', linkUrl: 'https://alpha.example' }, { url: '/media/b.png', alt: 'Beta', linkUrl: '' }, { url: '', alt: 'Nothing', linkUrl: '' }];
	const saved = await save(page, section(element('logo-strip', { items: logos, grayscale: true, scroll: true })));
	const content = saved.document.sections[0].columns[0].elements[0].content;

	const draw = (value: object, editing = false) => renderToStaticMarkup(elementBody({ ...createElement('logo-strip'), id: 'logos', content: value } as TPageElement, { sections: [] }, undefined, editing) as ReactElement);
	const still = draw({ ...content, scroll: false });
	assert.ok(still.includes('alt="Alpha"') && still.includes('href="https://alpha.example"') && still.includes('grayscale') && !still.includes('animate-logo-scroll'));
	assert.ok(!still.includes('Nothing') && still.split('<img').length === 3);
	// Scrolling holds a hidden copy to close the loop; on the canvas nothing moves
	const moving = draw(content);
	assert.ok(moving.includes('animate-logo-scroll') && moving.split('<img').length === 5 && moving.includes('aria-hidden="true"'));
	assert.ok(!draw(content, true).includes('animate-logo-scroll'));
	assert.equal(draw({ items: [] }), '');

	await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision + 1, document: { sections: [section(element('logo-strip', { items: [{ url: '/a.png', alt: '', linkUrl: 'javascript:alert(1)' }] }))] } }, 400, /./);
});

test('an embed shows a frame of a listed provider only, locked down, and nothing for anything else', async () => {
	const page = await create('Find us');
	const link = 'https://calendly.com/someone/30min';
	const saved = await save(page, section(element('embed', { url: link, height: 600, title: 'Book a call' })));
	const content = saved.document.sections[0].columns[0].elements[0].content;

	const draw = (value: object, editing = false) => renderToStaticMarkup(elementBody({ ...createElement('embed'), id: 'embed', content: value } as TPageElement, { sections: [] }, undefined, editing) as ReactElement);
	const shown = draw(content);
	assert.ok(shown.includes('<iframe') && shown.includes('src="https://calendly.com/someone/30min"') && shown.includes('title="Book a call"'));
	assert.ok(shown.includes('sandbox="allow-scripts allow-same-origin allow-popups allow-forms"') && !shown.includes('top-navigation'));
	assert.ok(shown.includes('referrerPolicy') || shown.includes('referrerpolicy="strict-origin-when-cross-origin"'));
	assert.ok(shown.includes('height:600px'));
	// A link that was saved before the list changed draws nothing; the canvas says why and loads nothing
	assert.equal(draw({ url: 'https://evil.example/x' }), '');
	assert.ok(!draw(content, true).includes('<iframe') && draw(content, true).includes('Calendly appears here'));
	assert.ok(draw({ url: 'https://evil.example/x' }, true).includes('cannot be embedded'));

	// An empty link is a draft; anything else off the list is refused, however the request is made
	const draft = await save({ ...page, revision: saved.revision }, section(element('embed', { url: '' })));
	for (const url of ['javascript:alert(1)', 'https://calendly.com.evil.example/x', 'https://youtube.com.evil.com/embed/x', 'data:text/html,hi']) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: draft.revision, document: { sections: [section(element('embed', { url }))] } }, 400, /Calendly/);
	}
	await fails('PUT', `/pages/${page.id}/document`, { revision: draft.revision, document: { sections: [section(element('embed', { url: link, height: 50 }))] } }, 400, /./);
});

test('a contents list can pick its heading levels, number them, fold, and change its look', () => {
	const head = (text: string, level: number) => ({ ...createElement('heading'), content: { text, level } }) as TPageElement;
	const doc = (contents: TPageElement) => ({ sections: [{ ...createSection(1), columns: [{ ...createSection(1).columns[0], elements: [head('Title', 1), head('Part', 2), head('Step', 3), head('Detail', 4), head('Next part', 2), contents] }] }] });
	const draw = (content: object) => {
		const contents = { ...createElement('table-of-contents'), content } as TPageElement;

		return renderToStaticMarkup(elementBody(contents, doc(contents)) as ReactElement);
	};

	// Unset: the headings of level 2 down, in a box, as before
	const first = draw({ title: 'In this page' });
	assert.ok(first.includes('Part') && first.includes('Detail') && !first.includes('>Title<') && first.includes('rounded-lg border') && !first.includes('<details'));

	// The range, with the level 1 heading allowed in
	const ranged = draw({ title: '', fromLevel: 1, toLevel: 2 });
	assert.ok(ranged.includes('>Title<') && ranged.includes('Next part') && !ranged.includes('Step'));

	// Numbers count up per level and restart under a new parent
	const numbered = draw({ title: '', numbered: true });
	assert.ok(numbered.includes('>1<') && numbered.includes('>1.1<') && numbered.includes('>1.1.1<') && numbered.includes('>2<'));

	// Folding, closed or open at the start
	const folded = draw({ title: 'Jump to', collapsible: true });
	assert.ok(folded.includes('<details>') && folded.includes('<summary'));
	assert.ok(draw({ title: 'Jump to', collapsible: true, openByDefault: true }).includes('<details open=""'));

	// Other looks
	assert.ok(!draw({ title: '', variant: 'plain' }).includes('rounded-lg') && draw({ title: '', variant: 'line' }).includes('border-l-2'));
});

test('a video takes a cover, a shape and a description, and its files count as used media', async () => {
	const draw = (content: object) => renderToStaticMarkup(elementBody({ ...createElement('video'), content } as TPageElement, { sections: [] }, undefined, false) as ReactElement);

	// A file with nothing else set looks as before
	const old = draw({ url: '/media/abc/clip.mp4' });
	assert.ok(old.includes('<video') && old.includes('preload="metadata"') && !old.includes('poster') && !old.includes('aspect-'));

	const file = draw({ url: '/media/abc/clip.mp4', poster: '/media/def/cover.jpg', ratio: 'square', title: 'Our team' });
	assert.ok(file.includes('poster="/media/def/cover.jpg"') && file.includes('aria-label="Our team"') && file.includes('aspect-square') && file.includes('preload="none"'));

	// A player of another site gets the title and the shape
	const embed = draw({ url: 'https://youtu.be/dQw4w9WgXcQ', ratio: 'wide', title: 'Intro' });
	assert.ok(embed.includes('title="Intro"') && embed.includes('aspect-[21/9]'));
	assert.ok(draw({ url: 'https://youtu.be/dQw4w9WgXcQ' }).includes('title="Video"'));

	// The files of the library that the video names are found by the usage scan like any other address
	const { addressesIn } = await import('../server/media-usage');
	const document = { sections: [{ ...createSection(1), columns: [{ ...createSection(1).columns[0], elements: [{ ...createElement('video'), content: { url: '/media/abc/clip.mp4', poster: '/media/def/cover.jpg' } } as TPageElement] }] }] };
	assert.deepEqual(addressesIn(document).map((item) => item.url).sort(), ['/media/abc/clip.mp4', '/media/def/cover.jpg']);

	const page = await create('Video page');
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(element('video', { url: '', ratio: 'cinema' }))] } }, 400, /./);
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [section(element('video', { url: '', poster: 'javascript:alert(1)' }))] } }, 400, /./);
});

test('the latest posts block can change its look, what each post shows, and link to all of them', async () => {
	const { BlockView } = await import('@/modules/page-builder/ui/components/render/blocks');
	const base = createBlockSection('latest-posts').block as Extract<TPageBlock, { type: 'latest-posts' }>;
	const posts = ['One', 'Two', 'Three'].map((title) => ({ title, slug: title.toLowerCase(), path: `/posts/${title.toLowerCase()}`, locale: 'en', seo_description: `About ${title}`, cover_url: '/media/a/cover.jpg', published_at: '2026-12-01T00:00:00Z', category: { name: 'News', slug: 'news' } }));
	const draw = (extra: object) => renderToStaticMarkup(h(BlockView, { block: { ...base, ...extra } as TPageBlock, editing: false, data: { posts } }));

	// Nothing set: cards in a grid with everything shown, no link below
	const first = draw({});
	assert.ok(first.includes('News') && first.includes('About One') && first.includes('cover.jpg') && first.includes('December') && !first.includes('Read all'));

	// The featured look makes the first post large, and the others stay in the grid
	const featured = draw({ variant: 'featured' });
	assert.equal(featured.split('@2xl:flex-row').length - 1, 1);
	assert.ok(featured.includes('@2xl:grid-cols-'));

	// The list look is rows, without columns
	const list = draw({ variant: 'list' });
	assert.ok(list.includes('flex-row') && !list.includes('grid-cols'));

	// Each part can be left out
	const bare = draw({ showCategory: false, showDate: false, showCover: false, showSummary: false });
	assert.ok(!bare.includes('News') && !bare.includes('December') && !bare.includes('cover.jpg') && !bare.includes('About One') && bare.includes('>One<'));

	// The link under the posts leads to the list of posts unless it is pointed elsewhere
	assert.ok(draw({ moreLabel: 'Read all' }).includes('href="/posts"'));
	assert.ok(draw({ moreLabel: 'Read all', moreUrl: '/blog' }).includes('href="/blog"'));
	const { localizeLinks } = await import('@/modules/page-builder/ui/localize-links');
	const doc = { sections: [{ ...createSection(1), block: { ...base, moreLabel: 'Read all', moreUrl: '/posts' } }] } as unknown as TPageDocument;
	assert.equal((localizeLinks(doc, (href) => `/id${href}`).sections[0].block as { moreUrl: string }).moreUrl, '/id/posts');

	const page = await create('Posts page');
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...createBlockSection('latest-posts'), block: { ...base, variant: 'wall' } }] } }, 400, /./);
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...createBlockSection('latest-posts'), block: { ...base, moreLabel: 'x', moreUrl: 'javascript:alert(1)' } }] } }, 400, /./);
});

test('the gallery, album and downloads blocks take spacing, limits, descriptions, layouts and button words', async () => {
	const { BlockView } = await import('@/modules/page-builder/ui/components/render/blocks');
	const draw = (block: object, data?: object) => renderToStaticMarkup(h(BlockView, { block: block as TPageBlock, editing: false, data: data as never }));
	const picture = (n: number) => ({ url: `/media/p${n}/pic.jpg`, alt: `Alt ${n}`, caption: `Caption ${n}`, description: `Longer words ${n}` });

	// A gallery saved before these existed looks the same
	const gallery = { ...createBlockSection('gallery').block, items: [1, 2, 3, 4].map(picture), showCaptions: true, lightbox: false } as Extract<TPageBlock, { type: 'gallery' }>;
	const old = draw(gallery);
	assert.ok(old.includes('gap-3') && old.includes('pic.jpg') && !old.includes('Longer words'));
	assert.equal(old.split('<figure').length - 1, 4);

	const tuned = draw({ ...gallery, gap: 'lg', limit: 2, showDescriptions: true });
	assert.ok(tuned.includes('gap-6') && tuned.includes('Longer words 1') && !tuned.includes('p3/pic.jpg'));
	assert.equal(tuned.split('<figure').length - 1, 2);
	assert.ok(draw({ ...gallery, layout: 'masonry', gap: 'sm' }).includes('mb-1.5'));

	// An album has the same spacing and limit
	const items = [1, 2, 3].map((n) => ({ url: `/media/a${n}/x.jpg`, name: `X${n}`, caption: '', mime_type: 'image/jpeg', size: 10 }));
	const album = { ...createBlockSection('album').block, gap: 'sm', limit: 1 };
	const shown = draw(album, { collection: { items } });
	assert.ok(shown.includes('gap-1.5') && shown.includes('a1/x.jpg') && !shown.includes('a2/x.jpg'));

	// Downloads: rows with the size as before, or boxes with the kind of file and our own button words
	const files = [{ url: '/media/f1/report.pdf', name: 'report.pdf', caption: '', mime_type: 'application/pdf', size: 2048 }];
	const downloads = createBlockSection('downloads').block as TPageBlock;
	const rows = draw(downloads, { collection: { title: 'Files', items: files } });
	assert.ok(rows.includes('divide-y') && rows.includes('2 KB') && !rows.includes('PDF ·') && rows.includes('Download'));
	const boxes = draw({ ...downloads, layout: 'grid', buttonLabel: 'Get it', showType: true, showSize: false }, { collection: { title: 'Files', items: files } });
	assert.ok(boxes.includes('grid-cols') && boxes.includes('Get it') && boxes.includes('PDF') && !boxes.includes('2 KB') && !boxes.includes('divide-y'));

	const page = await create('Blocks page');
	for (const bad of [{ ...gallery, gap: 'huge' }, { ...gallery, limit: 0 }, { ...album, limit: 500 }, { ...downloads, layout: 'table' }]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...createBlockSection('gallery'), block: bad }] } }, 400, /./);
	}
});

test('the card carousel takes spacing, arrows and autoplay settings, and an old one looks the same', async () => {
	const { BlockView } = await import('@/modules/page-builder/ui/components/render/blocks');
	const base = createBlockSection('card-carousel').block as Extract<TPageBlock, { type: 'card-carousel' }>;
	const withCards = { ...base, items: [1, 2, 3].map((n) => ({ imageUrl: '', title: `Card ${n}`, text: '', linkUrl: '', linkLabel: '' })) };
	const draw = (extra: object) => renderToStaticMarkup(h(BlockView, { block: { ...withCards, ...extra } as TPageBlock, editing: false }));

	// Nothing set: the arrows, the usual edge between cards, nothing moving by itself
	const first = draw({});
	assert.ok(first.includes('px-12') && first.includes('Previous slide') && first.includes('Card 3'));
	assert.ok(!first.includes('-ml-2') && !first.includes('-ml-8'));

	// Spacing replaces the usual edge on the row and on each card
	const tight = draw({ gap: 'sm' });
	assert.ok(tight.includes('-ml-2') && tight.includes('pl-2') && !tight.includes('-ml-4'));
	assert.ok(draw({ gap: 'lg' }).includes('-ml-8'));

	// Arrows off: no buttons, and no room kept for them
	const bare = draw({ showArrows: false });
	assert.ok(!bare.includes('Previous slide') && !bare.includes('px-12'));

	// Autoplay and loop only move the cards in the browser; the markup is the same, but the document must accept them
	const page = await create('Cards page');
	const saved = await save(page, { ...createBlockSection('card-carousel'), block: { ...withCards, autoplay: 5, loop: true, showDots: true } });
	assert.equal(saved.document.sections[0].block.autoplay, 5);
	for (const bad of [{ autoplay: 61 }, { autoplay: -1 }, { gap: 'huge' }, { loop: 'yes' }]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: saved.revision, document: { sections: [{ ...createBlockSection('card-carousel'), block: { ...withCards, ...bad } }] } }, 400, /./);
	}
});

test('the carousel can place its words, order them, and show a second button; an old slide looks the same', async () => {
	const { BlockView } = await import('@/modules/page-builder/ui/components/render/blocks');
	const base = createBlockSection('carousel').block as Extract<TPageBlock, { type: 'carousel' }>;
	const slide = { imageUrl: '', imageAlt: '', subtitle: 'Small', title: 'Big', text: 'Words', linkLabel: 'Go', linkUrl: '/a' };
	const draw = (extra: object, item: object = {}) => renderToStaticMarkup(h(BlockView, { block: { ...base, items: [{ ...slide, ...item }], ...extra } as TPageBlock, editing: false }));

	// Nothing set: in the middle, the small text above, a single button
	const first = draw({});
	assert.ok(first.includes('justify-center text-center') && first.includes('items-center') && first.includes('href="/a"'));
	assert.ok(first.includes('order-1">Small') && first.includes('order-2">Big') && !first.includes('variant') && first.split('data-slot="button"').length - 1 === 1);

	assert.ok(draw({ contentPosition: 'left' }).includes('justify-start text-left'));
	assert.ok(draw({ contentPosition: 'right' }).includes('justify-end text-right'));
	const bottom = draw({ contentPosition: 'bottom' });
	assert.ok(bottom.includes('items-end justify-center') && bottom.includes('pb-12'));

	// The small text can go under the title
	const swapped = draw({ textOrder: 'title-first' });
	assert.ok(swapped.includes('order-2">Small') && swapped.includes('order-1">Big'));

	// A second, outlined button beside the first, or on its own
	const two = draw({}, { secondaryLabel: 'More', secondaryUrl: '/b' });
	assert.equal(two.split('data-slot="button"').length - 1, 2);
	assert.ok(two.includes('href="/b"') && two.includes('border border-current'));
	assert.equal(draw({}, { linkLabel: '', secondaryLabel: 'More', secondaryUrl: '/b' }).split('data-slot="button"').length - 1, 1);

	// Its address follows the language of the page like the first one
	const { localizeLinks } = await import('@/modules/page-builder/ui/localize-links');
	const doc = { sections: [{ ...createSection(1), block: { ...base, items: [{ ...slide, secondaryLabel: 'More', secondaryUrl: '/b' }] } }] } as unknown as TPageDocument;
	assert.equal(((localizeLinks(doc, (href) => `/id${href}`).sections[0].block as { items: { secondaryUrl: string }[] }).items[0]).secondaryUrl, '/id/b');

	const page = await create('Slides page');
	for (const bad of [{ contentPosition: 'top' }, { textOrder: 'random' }]) {
		await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...createBlockSection('carousel'), block: { ...base, ...bad } }] } }, 400, /./);
	}
	await fails('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [{ ...createBlockSection('carousel'), block: { ...base, items: [{ ...slide, secondaryUrl: 'javascript:alert(1)' }] } }] } }, 400, /./);
});

test('the related-posts block draws its posts, and says where it works on the canvas when it has none', async () => {
	const { BlockView } = await import('@/modules/page-builder/ui/components/render/blocks');
	const block = createBlockSection('related-posts').block as TPageBlock;
	const posts = [{ title: 'Alpha', slug: 'alpha', path: '/posts/alpha', locale: 'en', seo_description: 'About alpha', cover_url: null, published_at: null, category: { name: 'News', slug: 'news' } }];

	const shown = renderToStaticMarkup(h(BlockView, { block, editing: false, data: { posts } }));
	assert.ok(shown.includes('Related posts') && shown.includes('Alpha') && shown.includes('href="/posts/alpha"'));
	// It follows the same look settings as the latest posts
	assert.ok(renderToStaticMarkup(h(BlockView, { block: { ...block, variant: 'list', showSummary: false } as TPageBlock, editing: false, data: { posts } })).includes('flex-row'));

	// Visitors get nothing without posts; the editor shows a hint
	assert.equal(renderToStaticMarkup(h(BlockView, { block, editing: false })), '');
	assert.ok(renderToStaticMarkup(h(BlockView, { block, editing: true })).includes('same category'));
});

test('the post-list block draws its first page with the controls, and only the posts on the canvas', async () => {
	const { BlockView } = await import('@/modules/page-builder/ui/components/render/blocks');
	const block = createBlockSection('post-list').block as TPageBlock;
	const posts = ['Alpha', 'Beta'].map((title) => ({ title, slug: title.toLowerCase(), path: `/posts/${title.toLowerCase()}`, locale: 'en', seo_description: `About ${title}`, cover_url: null, published_at: null, category: { name: 'News', slug: 'news' } }));
	const listing = { posts, total: 2, pages: 1, locale: 'en', categories: [{ name: 'News', slug: 'news' }] };
	const draw = (extra: object, editing = false, data: object | undefined = { listing }) => renderToStaticMarkup(h(BlockView, { block: { ...block, ...extra } as TPageBlock, editing, data: data as never }));

	// The first page is in the markup for search engines, with the search box and the category filter
	const first = draw({});
	assert.ok(first.includes('Alpha') && first.includes('Beta') && first.includes('role="search"') && first.includes('Search posts') && first.includes('All categories'));
	assert.ok(!first.includes('Newest first') && !first.includes('Pagination'));

	// Each control can be left out, and a language that is not English gets its own words
	assert.ok(!draw({ showSearch: false }).includes('role="search"'));
	assert.ok(!draw({ showCategories: false }).includes('All categories'));
	assert.ok(draw({ showSort: true }).includes('Newest first'));
	assert.ok(renderToStaticMarkup(h(BlockView, { block, editing: false, data: { listing: { ...listing, locale: 'id' } } })).includes('Cari berita'));

	// The views change how the posts are drawn
	assert.ok(draw({ view: 'cards' }).includes('flex-row'));
	assert.ok(!draw({ view: 'compact' }).includes('About Alpha'));

	// More posts than a page gives page buttons; the canvas has neither them nor the controls
	const many = { listing: { ...listing, total: 20, pages: 3 } };
	assert.ok(draw({}, false, many).includes('Pagination') && draw({}, false, many).includes('1 / 3'));
	const canvas = draw({}, true, many);
	assert.ok(canvas.includes('Alpha') && !canvas.includes('role="search"') && !canvas.includes('Pagination'));

	// Without posts visitors get nothing, and the editor a hint
	assert.equal(draw({}, false, { listing: { ...listing, posts: [] } }), '');
	assert.ok(draw({}, true, { listing: { ...listing, posts: [] } }).includes('No published posts'));
});
