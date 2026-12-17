import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import type { TPageDocument, TPageElement } from '@/modules/page-builder/contracts';
import { toTextElement } from '@/modules/page-builder/text-convert';
import { ok } from '../../../../tests/helpers';
import { PagesTable, PageVersionsTable } from '../server/schema';
import upgradeToTwo from '../upgrades/2';

const legacy = (type: string, content: object, settings: object = { align: 'left' }) => ({ id: `e-${Math.random()}`, type, settings, content }) as TPageElement;
const html = (element: TPageElement) => (element.type === 'text' ? element.content.html : null);
const document = (...elements: TPageElement[]): TPageDocument => ({
	sections: [
		{
			id: `s-${Math.random()}`,
			settings: { background: 'none', padding: 'md', width: 'contained' },
			columns: [{ id: `c-${Math.random()}`, width: { desktop: 12, tablet: 12, mobile: 12 }, elements }],
		},
	],
});

test('a heading, a paragraph and a rich text become the same Text, and keep their id and settings', () => {
	const settings = { align: 'center', color: 'muted', spaceAfter: 'lg' } as const;
	const heading = toTextElement(legacy('heading', { text: 'Our <story> & more', level: 2 }, settings));
	assert.equal(heading.type, 'text');
	assert.equal(html(heading), '<h2>Our &lt;story&gt; &amp; more</h2>');
	assert.deepEqual(heading.settings, settings);

	// A blank line starts a paragraph, a single line break stays one, and markup is not interpreted
	assert.equal(html(toTextElement(legacy('paragraph', { text: 'One\ntwo\n\nThree <b>x</b>' }))), '<p>One<br>two</p><p>Three &lt;b&gt;x&lt;/b&gt;</p>');
	assert.equal(html(toTextElement(legacy('rich-text', { html: '<p>Hi <strong>there</strong></p>' }))), '<p>Hi <strong>there</strong></p>');

	// Nothing typed stays nothing, and other elements are left alone
	assert.equal(html(toTextElement(legacy('heading', { text: '  ', level: 1 }))), '');
	assert.equal(html(toTextElement(legacy('paragraph', { text: '' }))), '');
	const button = legacy('button', { label: 'Go', url: '', variant: 'primary', newTab: false });
	assert.equal(toTextElement(button), button);
});

test('saving a page turns the older kinds of text into Text, and cleans its markup', async () => {
	const page = await ok('POST', '/pages', { title: 'Satu teks', locale: 'id', is_home: false });
	const saved = await ok('PUT', `/pages/${page.id}/document`, {
		revision: page.revision,
		document: document(legacy('heading', { text: 'Judul', level: 1 }), legacy('paragraph', { text: 'Isi' }), legacy('rich-text', { html: '<p onclick="x()">halo</p><script>alert(1)</script>' }), legacy('text', { html: '<h2 onclick="x()">Baru</h2>' })),
	});

	const elements = saved.document.sections[0].columns[0].elements as TPageElement[];
	assert.deepEqual(elements.map((element) => element.type), ['text', 'text', 'text', 'text']);
	assert.equal(html(elements[0]), '<h1>Judul</h1>');
	assert.equal(html(elements[1]), '<p>Isi</p>');
	assert.doesNotMatch(html(elements[2])!, /script|onclick/);
	assert.doesNotMatch(html(elements[3])!, /onclick/);
	assert.match(html(elements[3])!, /Baru/);
});

test('the data upgrade rewrites pages and their earlier versions, and a second run changes nothing', async () => {
	const old = document(legacy('heading', { text: 'Lama', level: 3 }), legacy('paragraph', { text: 'a\nb' }), legacy('quote', { text: 'q', author: '' }));
	const [page] = await db.insert(PagesTable).values({ locale: 'id', title: 'Migrasi teks', slug: 'migrasi-teks', document: old }).returning();
	await db.insert(PageVersionsTable).values({ page_id: page.id, version: 1, title: page.title, document: old });

	await db.transaction((tx) => upgradeToTwo(tx));
	const converted = async () => ({
		page: (await db.select().from(PagesTable).where(eq(PagesTable.id, page.id)))[0].document,
		version: (await db.select().from(PageVersionsTable).where(eq(PageVersionsTable.page_id, page.id)))[0].document,
	});
	const first = await converted();

	for (const copy of [first.page, first.version]) {
		const elements = copy.sections[0].columns[0].elements;
		assert.deepEqual(elements.map((element) => element.type), ['text', 'text', 'quote']);
		assert.equal(html(elements[0]), '<h3>Lama</h3>');
		assert.equal(html(elements[1]), '<p>a<br>b</p>');
		// The id stays, so the address of a heading is kept
		assert.equal(elements[0].id, old.sections[0].columns[0].elements[0].id);
	}

	await db.transaction((tx) => upgradeToTwo(tx));
	assert.deepEqual(await converted(), first);
});

test('a paragraph keeps its own alignment when the page is saved', async () => {
	const page = await ok('POST', '/pages', { title: 'Rata per baris', locale: 'id', is_home: false });
	const saved = await ok('PUT', `/pages/${page.id}/document`, {
		revision: page.revision,
		document: document(legacy('text', { html: '<h3>Judul</h3><p style="text-align: center">Tengah</p><p>Biasa</p>' })),
	});

	const result = html(saved.document.sections[0].columns[0].elements[0])!;
	assert.match(result, /<p style="text-align:\s*center">Tengah<\/p>/);
	assert.match(result, /<p>Biasa<\/p>/);
});

test('empty paragraphs at the end of a text are dropped, and the ones in between stay', async () => {
	const page = await ok('POST', '/pages', { title: 'Paragraf kosong', locale: 'id', is_home: false });
	const saved = await ok('PUT', `/pages/${page.id}/document`, {
		revision: page.revision,
		document: document(legacy('text', { html: '<h3>Aman</h3><p></p><p>Isi</p><p></p><p><br></p>' })),
	});

	assert.equal(html(saved.document.sections[0].columns[0].elements[0]), '<h3>Aman</h3><p></p><p>Isi</p>');
});
