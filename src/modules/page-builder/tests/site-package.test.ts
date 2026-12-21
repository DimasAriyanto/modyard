import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SITE_PACKAGES } from '@/modules/page-builder/site-packages';
import { PAGE_TEMPLATES } from '@/modules/page-builder/templates';
import { findTemplate } from '@/modules/page-builder/templates';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

const apply = (pack: string, locale = 'en') => ok('POST', '/pages/packages/apply', { package: pack, locale });
const menuOf = async (locale: string) => (await ok('GET', '/menus')).find((group: { placement: string; locale: string }) => group.placement === 'header-main' && group.locale === locale);

test('every package is made of page templates that exist', () => {
	assert.equal(new Set(SITE_PACKAGES.map((pack) => pack.id)).size, SITE_PACKAGES.length);

	for (const pack of SITE_PACKAGES) {
		assert.ok(pack.pages.length > 0, pack.id);
		assert.equal(new Set(pack.pages.map((item) => item.slug)).size, pack.pages.length, `${pack.id}: an address repeats`);
		assert.ok(pack.pages.filter((item) => item.home).length <= 1, `${pack.id}: more than one home page`);
		for (const item of pack.pages) assert.ok(PAGE_TEMPLATES.some((template) => template.id === item.template), `${pack.id}: ${item.template}`);
		if (pack.form) assert.ok(pack.pages.some((item) => item.slug === pack.form?.page), `${pack.id}: the form's page is not in the package`);
	}
	assert.ok(findTemplate('hero-plain'));
});

test('a package makes draft pages, a form and a menu, and shows them in the plan first', async () => {
	const plans = await ok('GET', '/pages/packages?locale=en');
	const plan = plans.find((item: { id: string }) => item.id === 'small-business');
	assert.deepEqual(plan.pages.map((page: { action: string }) => page.action), ['create', 'create', 'create', 'create']);
	assert.deepEqual([plan.form.action, plan.menu.action, plan.menu.items], ['create', 'create', 4]);

	const result = await apply('small-business');
	assert.equal(result.created_pages.length, 4);
	assert.equal(result.menu_items_added, 4);

	const pages = (await ok('GET', '/pages?limit=50')).map((entry: { translations: { id: string; slug: string; status: string; is_home: boolean }[] }) => entry.translations[0]);
	assert.equal(pages.length, 4);
	assert.ok(pages.every((page: { status: string }) => page.status === 'draft'), 'pages start as drafts');
	assert.equal(pages.find((page: { slug: string }) => page.slug === 'home').is_home, true);

	// The contact page shows the form the package made
	const contact = await ok('GET', `/pages/${result.created_pages.find((page: { slug: string }) => page.slug === 'contact').id}`);
	assert.match(JSON.stringify(contact.document), new RegExp(`"form_id":"${result.form_id}"`));
	assert.ok((await ok('GET', '/forms')).some((form: { id: string; name: string }) => form.id === result.form_id && form.name === 'Contact us'));

	const menu = await menuOf('en');
	assert.deepEqual(menu.items.map((item: { title: string }) => item.title), ['Home', 'About us', 'Services', 'Contact']);
	assert.ok(menu.items.every((item: { link_type: string; target_id: string }) => item.link_type === 'page' && pages.some((page: { id: string }) => page.id === item.target_id)));
});

test('running a package again adds nothing twice', async () => {
	const before = await apply('small-business');
	assert.equal(before.created_pages.length, 0);
	assert.equal(before.skipped_pages.length, 4);
	assert.equal(before.menu_items_added, 0);
	assert.equal((await ok('GET', '/forms')).filter((form: { name: string; locale: string }) => form.name === 'Contact us' && form.locale === 'en').length, 1);
	assert.equal((await menuOf('en')).items.length, 4);

	const plan = (await ok('GET', '/pages/packages?locale=en')).find((item: { id: string }) => item.id === 'small-business');
	assert.deepEqual([plan.menu.action, plan.form.action], ['none', 'reuse']);
	assert.deepEqual(plan.pages.map((page: { action: string }) => page.action), ['skip', 'skip', 'skip', 'skip']);

	// Another language starts from nothing
	const other = (await ok('GET', '/pages/packages?locale=id')).find((item: { id: string }) => item.id === 'small-business');
	assert.deepEqual(other.pages.map((page: { action: string }) => page.action), ['create', 'create', 'create', 'create']);
});

test('a package leaves an existing home page, an existing menu and other languages alone', async () => {
	await ok('POST', '/pages', { title: 'Our own home', locale: 'id', is_home: true, slug: 'start' });
	await ok('POST', '/menus', { title: 'Header', locale: 'id', placement: 'header-main', description: '', is_active: true });
	// A header menu that someone made by hand
	const group = await menuOf('id');
	await ok('PUT', `/menus/${group.id}/items`, {
		revision: group.revision,
		items: [{ id: 'mine', title: 'External', description: '', link_type: 'custom', target_id: null, url: 'https://example.test', new_tab: true, submenu: 'dropdown', visible: true, children: [] }],
	});

	const result = await apply('landing-page', 'id');
	assert.equal(result.created_pages.length, 1);
	const pages = (await ok('GET', '/pages?limit=50')).flatMap((entry: { translations: { slug: string; locale: string; is_home: boolean }[] }) => entry.translations).filter((page: { locale: string }) => page.locale === 'id');
	assert.equal(pages.find((page: { slug: string }) => page.slug === 'start').is_home, true, 'the home page that was there stays');
	assert.equal(pages.find((page: { slug: string }) => page.slug === 'home').is_home, false);

	const items = (await menuOf('id')).items;
	assert.deepEqual(items.map((item: { title: string }) => item.title), ['External', 'Home'], 'the hand made item stays and the page is added after it');
});

test('a page can be added to the menu, once', async () => {
	const page = await ok('POST', '/pages', { title: 'Careers', locale: 'en', is_home: false });
	assert.equal((await ok('POST', `/pages/${page.id}/menu`)).added, 1);
	assert.equal((await ok('POST', `/pages/${page.id}/menu`)).added, 0);
	assert.equal((await menuOf('en')).items.filter((item: { target_id: string }) => item.target_id === page.id).length, 1);
});

test('applying a package takes the right to manage pages, menus and forms', async () => {
	await fails('POST', '/pages/packages/apply', { package: 'nothing', locale: 'en' }, 404, /Site package/);

	const body = { package: 'landing-page', locale: 'id' };
	for (const missing of ['menu.page.manage', 'menu.navigation.manage', 'menu.form.manage']) {
		const held = ['menu.page.manage', 'menu.navigation.manage', 'menu.form.manage'].filter((key) => key !== missing);
		const user = await createUser(`without-${missing.replaceAll('.', '-')}`, held);
		assert.equal((await call('POST', '/pages/packages/apply', body, user)).status, 403, missing);
	}

	const all = await createUser('allowed', ['menu.page.manage', 'menu.navigation.manage', 'menu.form.manage']);
	assert.equal((await call('POST', '/pages/packages/apply', body, all)).status, 201);
});
