import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, ok } from '../../../../tests/helpers';

const visitor = { authorization: '' };

test('rental items and services are offered to the website under their own rules', async () => {
	const product = (name: string, extra: object) => ok('POST', '/products', { type: 'product', name, price: 999999, sku: `R-${name}`, ...extra });
	const unit = (product_id: string, extra: object = {}) => ok('POST', '/rentals/units', { product_id, daily_rate: 90000, quantity: 3, is_active: true, ...extra });

	const shown = await unit((await product('Web scooter', { show_on_website: true, image_url: '/uploads/products/s.jpg' })).id);
	const notShown = await unit((await product('Back scooter', {})).id);
	const inactive = await unit((await product('Old scooter', { show_on_website: true })).id, { is_active: false });

	const sources = await ok('GET', '/pages/catalog-sources');
	const rental = sources.find((source: { key: string }) => source.key === 'rental');
	assert.ok(rental, 'the rental source is offered');
	const offered = rental.items.map((item: { id: string }) => item.id);
	assert.ok(offered.includes(shown.id));
	assert.ok(!offered.includes(notShown.id));
	assert.ok(!offered.includes(inactive.id));

	// The price is the daily rate, not what the product sells for, and the stock stays private
	const page = await call('GET', `/pages/public/catalog/rental/${shown.id}`, undefined, undefined, visitor);
	assert.equal(page.status, 200);
	assert.deepEqual(page.data, { id: shown.id, name: 'Web scooter', description: null, price: 90000, unit: 'day', image_url: '/uploads/products/s.jpg' });
	assert.equal((await call('GET', `/pages/public/catalog/rental/${notShown.id}`, undefined, undefined, visitor)).status, 404);
	assert.equal((await call('GET', `/pages/public/catalog/rental/${inactive.id}`, undefined, undefined, visitor)).status, 404);

	// A service is listed apart from products
	const service = await ok('POST', '/products', { type: 'service', name: 'Web massage', price: 100, sku: 'R-svc', show_on_website: true });
	const goods = await ok('POST', '/products', { type: 'product', name: 'Web mug', price: 5, sku: 'R-mug', show_on_website: true });
	const services = (await ok('GET', '/pages/catalog-sources')).find((source: { key: string }) => source.key === 'service');
	const serviceIds = services.items.map((item: { id: string }) => item.id);
	assert.ok(serviceIds.includes(service.id));
	assert.ok(!serviceIds.includes(goods.id));
	assert.equal((await call('GET', `/pages/public/catalog/service/${goods.id}`, undefined, undefined, visitor)).status, 404);
});

test('the sitemap lists exactly the items that have a public page', async () => {
	const product = (name: string, extra: object) => ok('POST', '/products', { type: 'product', name, price: 10, sku: `M-${name}`, ...extra });
	const unit = (product_id: string, extra: object = {}) => ok('POST', '/rentals/units', { product_id, daily_rate: 5, quantity: 1, is_active: true, ...extra });

	const shown = await unit((await product('Map bike', { show_on_website: true })).id);
	const hidden = await unit((await product('Map hidden bike', {})).id);
	const service = await ok('POST', '/products', { type: 'service', name: 'Map service', price: 1, sku: 'M-svc', show_on_website: true });
	const retired = await ok('POST', '/products', { type: 'service', name: 'Map retired', price: 1, sku: 'M-old', show_on_website: true, is_active: false });

	const listed = await call('GET', '/pages/public/catalog-sitemap', undefined, undefined, visitor);
	assert.equal(listed.status, 200);
	const paths = (listed.data as { path: string; updated_at: string }[]).map((item) => item.path);

	assert.ok(paths.includes(`/catalog/rental/${shown.id}`));
	assert.ok(paths.includes(`/catalog/service/${service.id}`));
	assert.ok(paths.includes(`/catalog/product/${service.id}`), 'a service is also among the products and services');
	assert.ok(!paths.includes(`/catalog/rental/${hidden.id}`));
	assert.ok(!paths.some((path) => path.endsWith(retired.id)));
	assert.ok((listed.data as { updated_at: string }[]).every((item) => !!item.updated_at));
});
