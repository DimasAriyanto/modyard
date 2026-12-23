import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { mediaUsageOf } from '@/server/media-usage';
import { ProductsTable } from '../server/schema';
import upgrade from '../upgrades/3';
import { ok } from '../../../../tests/helpers';

const upload = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });
const create = (name: string, image_url?: string) => ok('POST', '/products', { type: 'product', name, price: 10, sku: `MEDIA-${name}`, image_url });

test('the photo of a product shows as a use of its file, follows a change and goes with the product', async () => {
	const first = await upload('product-first.jpg');
	const second = await upload('product-second.jpg');
	const product = await create('Lamp', first.url);

	const [use] = await mediaUsageOf(first.id);
	assert.deepEqual([use.id, use.kind, use.title, use.places], [product.id, 'Product', 'Lamp', ['Photo']]);

	// A change that leaves the photo out keeps it
	await ok('PUT', `/products/${product.id}`, { price: 12 });
	assert.equal((await mediaUsageOf(first.id)).length, 1);

	await ok('PUT', `/products/${product.id}`, { image_url: second.url });
	assert.deepEqual(await mediaUsageOf(first.id), []);
	assert.equal((await mediaUsageOf(second.id)).length, 1);

	await ok('PUT', `/products/${product.id}`, { image_url: '' });
	assert.deepEqual(await mediaUsageOf(second.id), []);

	await ok('PUT', `/products/${product.id}`, { image_url: second.url });
	await ok('DELETE', `/products/${product.id}`);
	assert.deepEqual(await mediaUsageOf(second.id), []);
});

test('the upgrade brings earlier photos into the library, once, and leaves other addresses alone', async () => {
	const own = await create('Old photo');
	const elsewhere = await create('Elsewhere');
	await db.update(ProductsTable).set({ image_url: '/uploads/products/earlier-photo.jpg' }).where(eq(ProductsTable.id, own.id));
	await db.update(ProductsTable).set({ image_url: 'https://example.test/pic.jpg' }).where(eq(ProductsTable.id, elsewhere.id));

	await db.transaction((tx) => upgrade(tx));
	await db.transaction((tx) => upgrade(tx));

	const [moved] = await db.select().from(ProductsTable).where(eq(ProductsTable.id, own.id));
	const id = /^\/media\/([0-9a-f-]{36})\/earlier-photo\.jpg$/.exec(moved.image_url ?? '')?.[1];
	assert.ok(id, `kept ${moved.image_url}`);
	assert.equal((await mediaUsageOf(id)).length, 1);

	const [other] = await db.select().from(ProductsTable).where(eq(ProductsTable.id, elsewhere.id));
	assert.equal(other.image_url, 'https://example.test/pic.jpg');
});
