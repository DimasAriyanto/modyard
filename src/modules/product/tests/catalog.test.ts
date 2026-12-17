import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, fails, ok } from '../../../../tests/helpers';

const block = (item_ids: string[]) => ({
	id: 's1',
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: [],
	block: { type: 'catalog', heading: '', source: 'product', item_ids, columns: 3, showPrice: true, detail: true, buttonLabel: '', buttonUrl: '' },
});

const create = (name: string, extra: Record<string, unknown> = {}) => ok('POST', '/products', { type: 'service', name, price: 100, sku: `SKU-${name}`, ...extra });

test('a product keeps its photo unless it is removed, and refuses unsafe addresses', async () => {
	const product = await create('Haircut', { image_url: '/uploads/products/a.jpg' });
	assert.equal(product.image_url, '/uploads/products/a.jpg');

	assert.equal((await ok('PUT', `/products/${product.id}`, { price: 120 })).image_url, '/uploads/products/a.jpg');
	assert.equal((await ok('PUT', `/products/${product.id}`, { image_url: '' })).image_url, null);
	await fails('POST', '/products', { type: 'service', name: 'Bad', price: 1, image_url: 'javascript:alert(1)' }, 400, /http/);
});

test('the catalog lists the chosen active items in order, with public fields only', async () => {
	const first = await create('Massage', { show_on_website: true });
	const second = await create('Consultation', { show_on_website: true });
	const hidden = await create('Retired', { is_active: false, show_on_website: true });
	const internal = await create('Internal only');

	const sources = await ok('GET', '/pages/catalog-sources');
	const offered = sources.find((source: { key: string }) => source.key === 'product')!.items.map((item: { id: string }) => item.id);
	assert.ok(offered.includes(first.id));
	assert.ok(!offered.includes(hidden.id));
	assert.ok(!offered.includes(internal.id), 'an item not switched on for the website is not offered');

	const data = await ok('POST', '/pages/blocks', {
		locale: 'en',
		document: { sections: [block([second.id, hidden.id, internal.id, first.id, 'not-an-id'])] },
	});
	assert.deepEqual(data.s1.items.map((item: { name: string }) => item.name), ['Consultation', 'Massage']);
	assert.deepEqual(Object.keys(data.s1.items[0]).sort(), ['description', 'id', 'image_url', 'name', 'price', 'unit']);

	assert.equal((await call('GET', '/pages/catalog-sources', undefined, undefined, { authorization: '' })).status, 401);
});

test('an item has its own public page only while it is active and switched on', async () => {
	const item = await create('Haircut page', { show_on_website: true, description: 'Cut and style' });
	const visitor = { authorization: '' };
	const open = (id: string, source = 'product') => call('GET', `/pages/public/catalog/${source}/${id}`, undefined, undefined, visitor);

	const found = await open(item.id);
	assert.equal(found.status, 200);
	assert.deepEqual(Object.keys(found.data).sort(), ['description', 'id', 'image_url', 'name', 'price', 'unit']);

	assert.equal((await open((await create('Private one')).id)).status, 404);
	assert.equal((await open(item.id, 'unknown')).status, 404);
	assert.equal((await open('not-an-id')).status, 404);

	await ok('PUT', `/products/${item.id}`, { show_on_website: false });
	assert.equal((await open(item.id)).status, 404);
	await ok('PUT', `/products/${item.id}`, { show_on_website: true, is_active: false });
	assert.equal((await open(item.id)).status, 404);
});
