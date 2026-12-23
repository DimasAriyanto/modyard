import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { TPageDocument } from '@/modules/page-builder/contracts';
import { MAX_SEARCH_TEXT, searchTerms, searchTextOf, snippetOf } from '@/modules/page-builder/search-text';

const settings = { align: 'left' };
const el = (id: string, type: string, content: object) => ({ id, type, settings, content });
const doc = (...elements: object[]) =>
	({ sections: [{ id: 's1', settings: {}, columns: [{ id: 'c1', width: { desktop: 12, tablet: 12, mobile: 12 }, elements }] }] }) as unknown as TPageDocument;

describe('search text of a page', () => {
	it('keeps the words a visitor reads, whatever element they are in', () => {
		const text = searchTextOf({
			title: 'Our services',
			seo_description: 'What we do',
			document: doc(
				el('a', 'text', { html: '<h2>Warranty</h2><p>Two years &amp; <strong>free</strong> repair&nbsp;visits</p>' }),
				el('b', 'list', { items: ['Quick start', 'Friendly staff'], ordered: false }),
				el('c', 'card-grid', { columns: 3, items: [{ imageUrl: '/media/x.png', title: 'Installation', text: 'We come to you', linkUrl: '/contact', linkLabel: 'Book now' }] }),
				el('d', 'accordion', { items: [{ title: 'Is it safe?', text: 'Yes, very' }] }),
				el('e', 'tabs', { items: [{ title: 'Basic', html: '<p>For one person</p>' }] }),
				el('f', 'pricing-table', { columns: 1, items: [{ name: 'Pro', price: '$19', period: 'per month', text: '', features: ['Ten seats'], buttonLabel: 'Buy', buttonUrl: '/buy' }] }),
				el('g', 'table', { rows: [['Cell one', 'Cell two']], header: false, caption: 'Prices' }),
				el('h', 'testimonials', { items: [{ quote: 'Great work', name: 'Dewi', role: 'Owner', imageUrl: '' }] }),
				el('i', 'group', { elements: [el('j', 'quote', { text: 'Nested words', author: 'Someone' })] }),
			),
		});
		for (const word of ['Our services', 'What we do', 'Warranty', 'Two years & free repair visits', 'Friendly staff', 'Installation', 'Book now', 'Is it safe?', 'For one person', '$19', 'Ten seats', 'Cell two', 'Prices', 'Great work', 'Owner', 'Nested words']) {
			assert.ok(text.includes(word), word);
		}
	});

	it('leaves out markup, icon marks, addresses and choices', () => {
		const text = searchTextOf({
			title: 'Home [[icon:Star]]',
			document: doc(
				el('a', 'heading', { text: '[[icon:Check]]Welcome', level: 1, icon: 'Smile' }),
				el('b', 'button', { label: 'Go', url: 'https://secret.example/path', variant: 'primary', newTab: true }),
				el('c', 'image', { url: '/media/photo.png', alt: 'A red door' }),
				el('d', 'text', { html: '<p class="x" onclick="y()">Plain</p><script>alert(1)</script>' }),
			),
		});
		assert.ok(text.includes('Home') && text.includes('Welcome') && text.includes('Go') && text.includes('A red door') && text.includes('Plain'));
		for (const hidden of ['icon:', '[[', 'Star', 'Smile', 'secret.example', '/media/', 'primary', '<p', 'onclick', 'class=']) assert.ok(!text.includes(hidden), hidden);
	});

	it('reads the words of a block, and keeps a long page within the limit', () => {
		const document = { sections: [{ id: 's1', settings: {}, columns: [], block: { type: 'milestones', heading: 'Our story', items: [{ period: '2020', title: 'Founded', text: 'It began' }] } }] } as unknown as TPageDocument;
		const text = searchTextOf({ title: 'About', document });
		assert.ok(text.includes('Our story') && text.includes('Founded') && text.includes('2020'));
		assert.equal(searchTextOf({ title: 'Long', document: doc(el('a', 'preformatted', { text: 'word '.repeat(60000) }), el('b', 'text', { html: 'x '.repeat(10) })) }).length <= MAX_SEARCH_TEXT, true);
	});
});

describe('what a visitor types', () => {
	it('is cut to words of letters and digits', () => {
		assert.deepEqual(searchTerms('  Garansi  "2 tahun" & (servis)!  '), ['garansi', '2', 'tahun', 'servis']);
		assert.deepEqual(searchTerms(`'; drop table pages; -- | ! : * <b>`), ['drop', 'table', 'pages', 'b']);
		assert.deepEqual(searchTerms('café Ünïcode'), ['café', 'ünïcode']);
		assert.deepEqual(searchTerms('!!! ??? :*'), []);
		assert.equal(searchTerms('a b c d e f g h i j').length, 6);
		assert.ok(searchTerms('x'.repeat(90))[0].length <= 40);
	});

	it('gets a piece of the text around the first match', () => {
		const text = `${'Intro words here. '.repeat(20)}The warranty lasts two years. ${'More words follow. '.repeat(20)}`;
		const snippet = snippetOf(text, ['warranty']);
		assert.ok(snippet.includes('warranty') && snippet.startsWith('… ') && snippet.endsWith(' …') && snippet.length < 260);
		assert.equal(snippetOf('Short text', ['text']), 'Short text');
		assert.ok(snippetOf('Nothing to find here', ['zzz']).startsWith('Nothing'));
	});
});
