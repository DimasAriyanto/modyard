import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

const visitor = { authorization: '' };
const section = () => ({
	id: `s-${Math.random()}`,
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [{ id: `c-${Math.random()}`, width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [{ id: `e-${Math.random()}`, type: 'heading', settings: { align: 'left' }, content: { text: 'Hi', level: 1 } }] }],
});

/** A published page, so its address is one visitors may know */
async function published(path: 'pages' | 'posts', title: string, extra: object = {}) {
	const entry = await ok('POST', `/${path}`, { title, locale: 'en', is_home: false, ...extra });
	const saved = await ok('PUT', `/${path}/${entry.id}/document`, { revision: entry.revision, document: { sections: [section()] } });
	await ok('POST', `/${path}/${entry.id}/publish`);

	return saved;
}

const rule = (from_path: string, to_path: string, extra: object = {}) => ({ locale: 'en', from_path, to_path, permanent: true, ...extra });
const lookup = async (path: string, locale = 'en') => (await call('GET', `/redirects/public?locale=${locale}&path=${encodeURIComponent(path)}`, undefined, undefined, visitor)).data;
const rules = async (search?: string) => (await ok('GET', `/redirects${search ? `?search=${search}` : ''}`)) as { id: string; from_path: string; to_path: string; permanent: boolean; is_automatic: boolean; locale: string }[];

test('a redirect is kept, found by anyone who asks for the old address, and checked when it is saved', async () => {
	const made = await ok('POST', '/redirects', rule('/Old-About/', '/about'));
	assert.equal(made.from_path, '/old-about', 'the address is compared without case or a trailing slash');
	assert.equal(made.is_automatic, false);

	assert.deepEqual(await lookup('/old-about'), { to: '/about', permanent: true, internal: true });
	assert.deepEqual(await lookup('/OLD-ABOUT/'), { to: '/about', permanent: true, internal: true });
	assert.equal(await lookup('/never-moved'), null);
	assert.equal(await lookup('/old-about', 'id'), null, 'another language is another site');

	await ok('POST', '/redirects', rule('/off-site', 'https://example.com/page?x=1', { permanent: false }));
	assert.deepEqual(await lookup('/off-site'), { to: 'https://example.com/page?x=1', permanent: false, internal: false });

	await fails('POST', '/redirects', rule('/old-about', '/elsewhere'), 400, /already has a redirect/);
	await fails('POST', '/redirects', rule('/same', '/same/'), 400, /cannot lead to the address it comes from/);
	await fails('POST', '/redirects', rule('no-slash', '/x'), 400, /starts with \//);
	await fails('POST', '/redirects', rule('/with space', '/x'), 400, /no spaces/);
	await fails('POST', '/redirects', rule('/gundala-admin/d/users', '/x'), 400, /used by the app itself/);
	await fails('POST', '/redirects', rule('/api/v1/pages', '/x'), 400, /used by the app itself/);
	await fails('POST', '/redirects', rule('/x-1', 'javascript:alert(1)'), 400, /starts with/);
	await fails('POST', '/redirects', rule('/x-2', '//evil.example'), 400, /starts with/);

	const updated = await ok('PUT', `/redirects/${made.id}`, rule('/old-about', '/about-us', { permanent: false }));
	assert.deepEqual([updated.to_path, updated.permanent], ['/about-us', false]);
	assert.equal((await rules('old-about')).length, 1);

	await ok('DELETE', `/redirects/${made.id}`);
	assert.equal(await lookup('/old-about'), null);
	assert.equal((await call('GET', `/redirects/${made.id}`)).status, 404);
	assert.equal((await call('GET', '/redirects/not-an-id')).status, 404);
});

test('redirects that lead to each other are followed, but never in a circle, and a chain is as permanent as its weakest step', async () => {
	await ok('POST', '/redirects', rule('/chain-a', '/chain-b'));
	await ok('POST', '/redirects', rule('/chain-b', '/chain-c', { permanent: false }));
	assert.deepEqual(await lookup('/chain-a'), { to: '/chain-c', permanent: false, internal: true });

	await fails('POST', '/redirects', rule('/chain-c', '/chain-a'), 400, /circle/);
	await fails('POST', '/redirects', rule('/chain-c', '/chain-b'), 400, /circle/);
	assert.equal(await lookup('/chain-c'), null);

	// A chain longer than the limit is not followed to its end
	for (let step = 1; step <= 7; step += 1) await ok('POST', '/redirects', rule(`/long-${step}`, `/long-${step + 1}`));
	const far = await lookup('/long-1');
	assert.equal(far.to, '/long-6', 'it stops after five steps');
});

test('a redirect cannot be made from an address where a page lives', async () => {
	await ok('POST', '/pages', { title: 'Alive page', locale: 'en', is_home: false });
	await fails('POST', '/redirects', rule('/alive-page', '/elsewhere'), 400, /page lives at this address/);

	const category = await ok('POST', '/post-categories', { name: 'Redirect news', locale: 'en', is_active: true });
	await ok('POST', '/posts', { title: 'Alive post', category_id: category.id, locale: 'en', seo_description: 'x' });
	await fails('POST', '/redirects', rule('/posts/alive-post', '/elsewhere'), 400, /page lives at this address/);
	assert.ok((await ok('POST', '/redirects', rule('/alive-page/deeper', '/elsewhere'))).id, 'only the address of a page itself is protected');
});

test('changing the address of a published page leaves a redirect, and it follows later moves', async () => {
	const page = await published('pages', 'Moving page');
	assert.equal(page.slug, 'moving-page');

	const moved = await ok('PUT', `/pages/${page.id}`, { slug: 'moved-page' });
	assert.equal(moved.slug, 'moved-page');
	const first = (await rules('moving-page'))[0];
	assert.deepEqual([first.from_path, first.to_path, first.permanent, first.is_automatic], ['/moving-page', '/moved-page', true, true]);
	assert.deepEqual(await lookup('/moving-page'), { to: '/moved-page', permanent: true, internal: true });

	// The first old address is sent straight to the newest one, not through the middle one
	await ok('PUT', `/pages/${page.id}`, { slug: 'moved-again' });
	assert.equal((await rules()).find((item) => item.from_path === '/moving-page')?.to_path, '/moved-again');
	assert.equal((await rules()).find((item) => item.from_path === '/moved-page')?.to_path, '/moved-again');

	// Back to an old address: a page lives there again, so nothing is left to redirect from it
	await ok('PUT', `/pages/${page.id}`, { slug: 'moving-page' });
	assert.equal(await lookup('/moving-page'), null);
	assert.deepEqual(await lookup('/moved-page'), { to: '/moving-page', permanent: true, internal: true });
	assert.ok(!(await rules()).some((item) => item.to_path === item.from_path), 'nothing leads to itself');
});

test('no redirect is left when it is switched off, when the page was never public, or when only the title changes', async () => {
	const quiet = await published('pages', 'Quiet page');
	await ok('PUT', `/pages/${quiet.id}`, { slug: 'quiet-page-new', create_redirect: false });
	assert.equal(await lookup('/quiet-page'), null);

	const draft = await ok('POST', '/pages', { title: 'Draft only', locale: 'en', is_home: false });
	await ok('PUT', `/pages/${draft.id}`, { slug: 'draft-only-new' });
	assert.equal(await lookup('/draft-only'), null);

	const same = await published('pages', 'Same address');
	await ok('PUT', `/pages/${same.id}`, { title: 'Another title' });
	assert.equal((await rules('same-address')).length, 0);
});

test('a new page at the address of a redirect takes it over', async () => {
	await ok('POST', '/redirects', rule('/taken-over', '/somewhere'));
	assert.deepEqual(await lookup('/taken-over'), { to: '/somewhere', permanent: true, internal: true });

	await ok('POST', '/pages', { title: 'Taken over', locale: 'en', is_home: false });
	assert.equal(await lookup('/taken-over'), null);
});

test('a post that moves is redirected from its own path', async () => {
	const category = await ok('POST', '/post-categories', { name: 'Moves', locale: 'en', is_active: true });
	const entry = await ok('POST', '/posts', { title: 'Old news', category_id: category.id, locale: 'en', seo_description: 'x' });
	const saved = await ok('PUT', `/posts/${entry.id}/document`, { revision: entry.revision, document: { sections: [section()] } });
	await ok('POST', `/posts/${saved.id}/publish`);

	await ok('PUT', `/posts/${saved.id}`, { slug: 'fresh-news' });
	assert.deepEqual(await lookup('/posts/old-news'), { to: '/posts/fresh-news', permanent: true, internal: true });
});

test('redirects have their own right, and the change is written to the audit log', async () => {
	const viewer = await createUser('redirect-viewer', ['menu.redirect.view']);
	const manager = await createUser('redirect-manager', ['menu.redirect.view', 'menu.redirect.manage']);
	const stranger = await createUser('redirect-stranger', ['menu.seo.view']);

	assert.equal((await call('GET', '/redirects', undefined, stranger)).status, 403);
	assert.equal((await call('GET', '/redirects', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/redirects', rule('/viewer-made', '/x'), viewer)).status, 403);
	const made = await call('POST', '/redirects', rule('/manager-made', '/x'), manager);
	assert.equal(made.status, 201);
	assert.equal((await call('DELETE', `/redirects/${made.data.id}`, undefined, viewer)).status, 403);

	const log = await ok('GET', `/audit-logs?entity=redirect&entity_id=${made.data.id}`);
	assert.ok(JSON.stringify(log).includes('create'), 'the creation is in the log');
});
