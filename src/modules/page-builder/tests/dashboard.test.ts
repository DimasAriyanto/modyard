import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, ok } from '../../../../tests/helpers';

test('the summary counts content and lists drafts, only for what the user may see', async () => {
	const before = await ok('GET', '/site/dashboard');
	const page = await ok('POST', '/pages', { title: 'Dashboard page', locale: 'id', is_home: false });

	const after = await ok('GET', '/site/dashboard');
	assert.equal(after.drafts, before.drafts + 1);
	assert.equal(after.published_pages, before.published_pages);
	assert.equal(after.continue_editing[0].id, page.id);

	const writer = await createUser('dashboard-writer', ['menu.post.view']);
	const limited = (await call('GET', '/site/dashboard', undefined, writer)).data;
	assert.deepEqual([limited.published_pages, limited.media, limited.drafts], [null, null, 0]);
	assert.deepEqual(limited.continue_editing, []);

	const stranger = await createUser('dashboard-stranger', ['menu.contact.view']);
	assert.equal((await call('GET', '/site/dashboard', undefined, stranger)).status, 403);
});
