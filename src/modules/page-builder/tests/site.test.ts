import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMenuItem, moveItem, stepItem } from '@/modules/page-builder/ui/menu-tree';
import { DEFAULT_INFORMATION, DEFAULT_THEME, type TMenuItem } from '@/modules/page-builder/site-contracts';
import { lookStyles } from '@/modules/page-builder/site-style';
import { siteSettingRepository } from '@/modules/page-builder/server/site-repository';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

let next = 0;
const item = (title: string, extra: Partial<TMenuItem> = {}): TMenuItem => ({ ...createMenuItem(), id: `i${++next}`, title, link_type: 'custom', url: '/contact', ...extra });
const group = (placement: string, extra: object = {}) => ok('POST', '/menus', { title: placement, locale: 'id', placement, description: '', is_active: true, ...extra });
const chrome = async (locale = 'id') => (await call('GET', `/site/public?locale=${locale}`)).data;
const heading = {
	id: 's1',
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [{ id: 'c1', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [{ id: 'e1', type: 'heading', settings: { align: 'left' }, content: { text: 'Isi', level: 1 } }] }],
};
const publishedPage = async (title: string) => {
	const page = await ok('POST', '/pages', { title, locale: 'id', is_home: false });
	await ok('PUT', `/pages/${page.id}/document`, { revision: page.revision, document: { sections: [heading] } });
	return ok('POST', `/pages/${page.id}/publish`);
};

test('without any setup the site keeps its own header and footer', async () => {
	const site = await chrome();
	assert.deepEqual([site.header.main, site.header.layout, site.footer.layout], [[], 'classic', 'columns']);
	assert.deepEqual(site.metadata, {});
});

test('a menu shows only what visitors can open', async () => {
	const draft = await ok('POST', '/pages', { title: 'Rahasia', locale: 'id', is_home: false });
	const live = await publishedPage('Profil');
	const menu = await group('header-main');
	await fails('POST', '/menus', { title: 'Lain', locale: 'id', placement: 'header-main', description: '', is_active: true }, 400, /already sits there/);

	const items = [
		item('Profil', { link_type: 'page', target_id: live.id, url: '' }),
		item('Rahasia', { link_type: 'page', target_id: draft.id, url: '' }),
		item('Disembunyikan', { visible: false }),
		item('Judul kosong', { link_type: 'heading', url: '' }),
		item('Lainnya', { link_type: 'heading', url: '', submenu: 'mega', children: [item('Kontak')] }),
	];
	await ok('PUT', `/menus/${menu.id}/items`, { revision: menu.revision, items });

	const { main } = (await chrome()).header;
	assert.deepEqual(main.map((link: { title: string; href: string | null }) => [link.title, link.href]), [['Profil', '/profil'], ['Lainnya', null]]);
	assert.equal(main[1].mega, true);
	// Another language falls back to the default one
	assert.equal((await chrome('en')).header.main.length, 2);

	await fails('PUT', `/menus/${menu.id}/items`, { revision: menu.revision, items: [] }, 400, /changed somewhere else/);
});

test('menu items are checked', async () => {
	const menu = await group('footer-main');
	const save = (items: unknown[]) => fails('PUT', `/menus/${menu.id}/items`, { revision: menu.revision, items }, 400, /./);

	await save([item('x', { url: 'javascript:alert(1)' })]);
	await save([item('x', { link_type: 'page', target_id: null })]);
	await save([item('a', { children: [item('b', { children: [item('c', { children: [item('d')] })] })] })]);
});

test('the tree moves items without nesting too deep', () => {
	const [a, b, c] = [item('a'), item('b'), item('c')];
	const titles = (items: TMenuItem[]): unknown[] => items.map((entry) => (entry.children.length ? [entry.title, titles(entry.children)] : entry.title));
	const tree = [a, b, c];

	assert.deepEqual(titles(stepItem(tree, b.id, 'up')!), ['b', 'a', 'c']);
	assert.deepEqual(titles(stepItem(tree, b.id, 'indent')!), [['a', ['b']], 'c']);
	assert.equal(stepItem(tree, a.id, 'indent'), null);

	const nested = moveItem(moveItem(tree, b.id, a.id, 'inside')!, c.id, b.id, 'inside')!;
	assert.deepEqual(titles(nested), [['a', [['b', ['c']]]]]);
	assert.deepEqual(titles(stepItem(nested, c.id, 'outdent')!), [['a', ['b', 'c']]]);
	assert.equal(moveItem(nested, a.id, c.id, 'inside'), null);
	assert.equal(moveItem([item('d'), ...nested], a.id, 'missing', 'before'), null);
	const d = item('d');
	assert.equal(moveItem([d, ...nested], d.id, c.id, 'inside'), null);
});

test('SEO settings of a page fill in from the global ones', async () => {
	const page = await publishedPage('Layanan Kami');
	const base = {
		locale: 'id', meta_title: '', meta_description: '', keywords: '', canonical_url: '',
		og_title: '', og_description: '', twitter_title: '', twitter_description: '', indexable: true, followable: true,
	};
	const publicPage = async () => (await call('GET', '/pages/public/slug/layanan-kami?locale=id')).data;
	assert.equal((await publicPage()).seo, null);

	await ok('PUT', '/seo', { ...base, target_type: 'global', target_id: null, keywords: 'umum', meta_description: 'Situs kami' });
	assert.deepEqual([(await publicPage()).seo.keywords, (await publicPage()).seo.meta_description], ['umum', '']);
	assert.equal((await chrome()).metadata.description, 'Situs kami');

	await ok('PUT', '/seo', { ...base, target_type: 'page', target_id: page.id, meta_title: 'Judul SEO' });
	await ok('PUT', '/seo', { ...base, target_type: 'page', target_id: page.id, meta_title: 'Judul Baru', indexable: false });
	assert.equal((await ok('GET', '/seo')).length, 2);
	assert.deepEqual([(await publicPage()).seo.meta_title, (await publicPage()).seo.indexable], ['Judul Baru', false]);

	const paths = (await call('GET', '/site/public/sitemap')).data.map((entry: { path: string }) => entry.path);
	assert.ok(paths.includes('/profil'));
	assert.ok(!paths.includes('/layanan-kami') && !paths.includes('/rahasia'));

	await fails('PUT', '/seo', { ...base, target_type: 'post', target_id: page.id }, 400, /same language/);
	await fails('PUT', '/seo', { ...base, target_type: 'global', target_id: page.id }, 400, /./);

	// Deleting the page takes its settings with it
	await ok('DELETE', `/pages/${page.id}`);
	assert.equal((await ok('GET', '/seo')).length, 1);
});

test('theme and information shape the public site', async () => {
	await ok('PUT', '/site/theme', {
		...DEFAULT_THEME,
		headerLayout: 'stacked',
		showFooterMap: true,
		colors: { ...DEFAULT_THEME.colors, accent: '#ff0000' },
		// Saved without an icon, as themes from before icons were
		headerButtons: [{ id: 'b1', label: 'Daftar', url: '/register', newTab: false, variant: 'default', size: 'sm' }],
	});
	await ok('PUT', '/site/information', { ...DEFAULT_INFORMATION, city: 'Depok', tagline: 'Selalu ada', phoneExtension: '12', mobile: '0812', whatsapp: '0813' });

	// The map comes from the settings, and only an address that can be embedded is used
	await ok('PUT', '/settings', { maps_url: '<iframe src="https://www.google.com/maps/embed?pb=x"></iframe>' });

	const site = await chrome();
	assert.deepEqual([site.footer.phoneExtension, site.footer.phones.map((phone: { kind: string }) => phone.kind), site.whatsapp], ['12', ['mobile', 'whatsapp'], '0813']);
	assert.deepEqual([site.header.layout, site.header.buttons.length, site.colors.accent], ['stacked', 1, '#ff0000']);
	assert.deepEqual([site.footer.address, site.footer.tagline, site.header.tagline], ['Depok', 'Selalu ada', 'Selalu ada']);
	assert.equal(site.header.buttons[0].icon, '');
	assert.equal(site.footer.mapUrl, 'https://www.google.com/maps/embed?pb=x');
	await ok('PUT', '/settings', { maps_url: 'https://maps.app.goo.gl/abc' });
	assert.equal((await chrome()).footer.mapUrl, null);

	// Colors end up in a style tag, so nothing but a color is accepted
	await fails('PUT', '/site/theme', { ...DEFAULT_THEME, colors: { ...DEFAULT_THEME.colors, accent: 'red}body{display:none' } }, 400, /./);
});

test('navigation, SEO and appearance have their own permissions', async () => {
	const editor = await createUser('menu-editor', ['menu.navigation.view']);
	assert.equal((await call('GET', '/menus', undefined, editor)).status, 200);
	assert.equal((await call('POST', '/menus', { title: 'x', locale: 'en', placement: 'header-main', description: '', is_active: true }, editor)).status, 403);
	assert.equal((await call('GET', '/seo', undefined, editor)).status, 403);
	assert.equal((await call('GET', '/site/theme', undefined, editor)).status, 403);
});

test('short texts follow the language, with the default one for what is left blank', async () => {
	await ok('PUT', '/settings', { description: 'Deskripsi', translations: { description: { en: 'Description' } } });
	await ok('PUT', '/site/information', { ...DEFAULT_INFORMATION, tagline: 'Slogan', taglineTranslations: { en: 'Motto' } });
	await ok('PUT', '/site/theme', {
		...DEFAULT_THEME,
		headerButtons: [{ id: 'b1', label: 'Daftar', labels: { en: 'Register' }, url: '/contact', newTab: false, variant: 'default', size: 'sm', icon: '' }],
		copyrightText: 'Hak cipta',
		copyrightTranslations: { en: '' },
	});

	const texts = async (locale: string) => {
		const site = await chrome(locale);
		const settings = await ok('GET', `/settings?locale=${locale}`);

		return [settings.description, site.header.tagline, site.footer.tagline, site.header.buttons[0].label, site.footer.copyrightText];
	};

	assert.deepEqual(await texts('id'), ['Deskripsi', 'Slogan', 'Slogan', 'Daftar', 'Hak cipta']);
	assert.deepEqual(await texts('en'), ['Description', 'Motto', 'Motto', 'Register', 'Hak cipta']);
	// The labels of the other languages stay on the server
	assert.equal('labels' in (await chrome('en')).header.buttons[0], false);
	// Without a language, the admin gets the main text
	assert.equal((await ok('GET', '/settings')).description, 'Deskripsi');
});

test('a menu of another language starts as a copy, and links follow the visitor', async () => {
	const page = await publishedPage('Beranda Kami');
	const menu = await group('footer-secondary');
	const items = [item('Beranda Kami', { link_type: 'page', target_id: page.id, url: '' }), item('Tulis sendiri', { link_type: 'page', target_id: page.id, url: '' })];
	await ok('PUT', `/menus/${menu.id}/items`, { revision: menu.revision, items });
	const links = async (locale: string) => (await chrome(locale)).footer.secondary.map((link: { title: string; href: string }) => [link.title, link.href]);

	const english = await ok('POST', `/pages/${page.id}/translations`, { locale: 'en' });
	await ok('PUT', `/pages/${english.id}`, { title: 'Our Home', slug: 'our-home' });
	// The English page is not public yet
	assert.deepEqual((await links('en')).map((link: string[]) => link[1]), ['/beranda-kami', '/beranda-kami']);
	await ok('POST', `/pages/${english.id}/publish`);
	assert.deepEqual((await links('en')).map((link: string[]) => link[1]), ['/our-home', '/our-home']);

	const copy = await ok('POST', `/menus/${menu.id}/translations`, { locale: 'en' });
	assert.deepEqual([copy.locale, copy.placement, copy.is_active], ['en', 'footer-secondary', false]);
	assert.deepEqual(copy.items.map((entry: TMenuItem) => [entry.title, entry.target_id]), [['Our Home', english.id], ['Tulis sendiri', english.id]]);
	await fails('POST', `/menus/${menu.id}/translations`, { locale: 'en' }, 400, /already sits there/);

	// Shown only once it is switched on
	assert.deepEqual((await links('en')).map((link: string[]) => link[0]), ['Beranda Kami', 'Tulis sendiri']);
	await ok('PUT', `/menus/${copy.id}`, { is_active: true });
	assert.deepEqual((await links('en')).map((link: string[]) => link[0]), ['Our Home', 'Tulis sendiri']);
	assert.deepEqual((await links('id')).map((link: string[]) => link[1]), ['/beranda-kami', '/beranda-kami']);
});

test('the look of the site is made only from named choices, and nothing at all while they are the defaults', async () => {
	assert.equal(lookStyles(DEFAULT_THEME), '');
	assert.equal(lookStyles({ font: 'inter', buttonShape: 'rounded', spacing: 'normal' }), ':root{--font-sans:var(--font-inter), ui-sans-serif, system-ui, sans-serif;}');
	assert.match(lookStyles({ font: 'lora', buttonShape: 'rounded', spacing: 'normal' }), /var\(--font-lora\), ui-serif, Georgia, serif/);
	assert.equal(lookStyles({ font: 'geist', buttonShape: 'pill', spacing: 'airy' }), ':root{--space:1.25;}[data-slot="button"]:not([data-size^="icon"]){border-radius:9999px}');
	assert.match(lookStyles({ font: 'geist', buttonShape: 'square', spacing: 'compact' }), /--space:0\.75;.*border-radius:0\}/);
});

test('the look is saved with the theme, reaches the public site, and an older theme keeps reading', async () => {
	// A theme saved before the look existed: its other settings stay, and the look is what it always was
	await siteSettingRepository.set('theme', { ...DEFAULT_THEME, headerLayout: 'centered', font: undefined, buttonShape: undefined, spacing: undefined });
	assert.deepEqual([(await ok('GET', '/site/theme')).headerLayout, (await ok('GET', '/site/theme')).font, (await chrome()).style], ['centered', 'geist', '']);

	await ok('PUT', '/site/theme', { ...DEFAULT_THEME, font: 'poppins', buttonShape: 'pill', spacing: 'airy' });
	const theme = await ok('GET', '/site/theme');
	assert.deepEqual([theme.font, theme.buttonShape, theme.spacing], ['poppins', 'pill', 'airy']);
	const { style } = await chrome();
	assert.match(style, /--font-sans:var\(--font-poppins\)/);
	assert.match(style, /--space:1\.25/);
	assert.match(style, /border-radius:9999px/);

	// Only the named choices are accepted, as the result ends up in a style tag
	for (const bad of [{ font: 'Comic Sans' }, { font: 'x}body{display:none' }, { buttonShape: 'oval' }, { spacing: '2rem' }]) {
		await fails('PUT', '/site/theme', { ...DEFAULT_THEME, ...bad }, 400, /./);
	}

	await ok('PUT', '/site/theme', DEFAULT_THEME);
	assert.equal((await chrome()).style, '');
});

test('the editor of a menu is told which items the website leaves out, and why', async () => {
	const live = await publishedPage('Tersedia');
	const draft = await ok('POST', '/pages', { title: 'Belum terbit', locale: 'id', is_home: false });
	const gone = await publishedPage('Akan dihapus');
	const menu = await group('header-secondary');

	const items = [
		item('Tersedia', { link_type: 'page', target_id: live.id, url: '' }),
		item('Belum terbit', { link_type: 'page', target_id: draft.id, url: '' }),
		item('Akan dihapus', { link_type: 'page', target_id: gone.id, url: '' }),
		item('Lainnya', { link_type: 'heading', url: '', children: [item('Anak', { link_type: 'page', target_id: draft.id, url: '' }), item('Kontak')] }),
	];
	await ok('PUT', `/menus/${menu.id}/items`, { revision: menu.revision, items });
	await ok('DELETE', `/pages/${gone.id}`);

	// Custom links and headings are never a problem; a draft is hidden; a deleted page is missing, also inside a heading
	const problems = await ok('GET', `/menus/${menu.id}/problems`);
	assert.deepEqual(problems, { [items[1].id]: 'hidden', [items[2].id]: 'missing', [items[3].children[0].id]: 'hidden' });

	// A menu that does not exist has no problems to report
	const unreachable = await call('GET', `/menus/00000000-0000-4000-8000-000000000000/problems`);
	assert.equal(unreachable.status, 404);
});
