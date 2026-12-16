import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

test('categories have unique names and products survive their removal', async () => {
	const category = await ok('POST', '/product-categories', { name: 'Kamar' });
	await fails('POST', '/product-categories', { name: 'kamar' }, 400, /already exists/);

	const product = await ok('POST', '/products', { type: 'service', name: 'Deluxe', price: 350000.5, sku: 'RM-1', category_id: category.id });
	assert.equal(product.price, 350000.5);
	await ok('DELETE', `/product-categories/${category.id}`);
	assert.equal((await ok('GET', `/products/${product.id}`)).category_id, null);
});

test('price and SKU are validated', async () => {
	await fails('POST', '/products', { type: 'service', name: 'X', price: -1 }, 400, /negative/);
	await ok('POST', '/products', { type: 'product', name: 'A', price: 1, sku: 'SKU-1' });
	await fails('POST', '/products', { type: 'product', name: 'B', price: 1, sku: 'SKU-1' }, 400, /SKU/i);
	assert.equal((await ok('GET', '/products?search=sku-1')).length, 1);
});

test('permissions', async () => {
	const viewer = await createUser('product-viewer', ['menu.product.view']);
	assert.equal((await call('GET', '/products', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/products', { type: 'service', name: 'X', price: 1 }, viewer)).status, 403);
});

test('a product takes its unit from the units table', async () => {
	const unit = await ok('POST', '/uoms', { name: 'Carton' });
	const product = await ok('POST', '/products', { type: 'product', name: 'Boxed', price: 1, unit: 'ignored', unit_id: unit.id });
	assert.deepEqual([product.unit, product.unit_id], ['Carton', unit.id]);
	assert.ok((await ok('GET', '/products/lookup/units')).some((option: { id: string }) => option.id === unit.id));

	// Typed text alone still works, and no longer points to a unit
	const typed = await ok('PUT', `/products/${product.id}`, { unit: 'crate' });
	assert.deepEqual([typed.unit, typed.unit_id], ['crate', null]);

	await fails('POST', '/products', { type: 'product', name: 'Lost', price: 1, unit_id: '00000000-0000-4000-8000-000000000000' }, 404, /Unit/);

	// Removing a unit keeps the name on its products
	const again = await ok('PUT', `/products/${product.id}`, { unit_id: unit.id });
	await ok('DELETE', `/uoms/${unit.id}`);
	assert.deepEqual([(await ok('GET', `/products/${again.id}`)).unit, (await ok('GET', `/products/${again.id}`)).unit_id], ['Carton', null]);
});

test('the list can be narrowed to one type', async () => {
	await ok('POST', '/products', { type: 'service', name: 'Filtered haircut', price: 1 });
	await ok('POST', '/products', { type: 'product', name: 'Filtered shampoo', price: 1 });

	const services = await ok('GET', '/products?search=filtered&type=service');
	assert.deepEqual(services.map((product: { name: string }) => product.name), ['Filtered haircut']);
	// An unknown type is ignored
	assert.equal((await ok('GET', '/products?search=filtered&type=nothing')).length, 2);
});
