import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { daysFromToday, fails, ok } from '../../../../tests/helpers';
import { RentalUnitsTable } from '../server/schema';
import upgrade from '../upgrades/2';
import moveDescriptions from '../upgrades/3';

const item = (body: object) => ({ daily_rate: 1000, quantity: 1, is_active: true, ...body });

test('a rental item is a product, named after it', async () => {
	const product = await ok('POST', '/products', { type: 'product', name: 'Projector', price: 500 });
	const unit = await ok('POST', '/rentals/units', item({ product_id: product.id }));
	assert.equal(unit.name, 'Projector');
	await fails('POST', '/rentals/units', item({ product_id: product.id }), 400, /already a rental item/);

	await ok('PUT', `/products/${product.id}`, { type: 'product', name: 'Projector HD', price: 500 });
	const customer = await ok('POST', '/contacts', { name: 'Item renter' });
	const rental = await ok('POST', '/rentals', {
		customer_id: customer.id,
		unit_id: unit.id,
		quantity: 1,
		start_date: daysFromToday(1),
		end_date: daysFromToday(2),
		daily_rate: 1000,
	});
	assert.equal(rental.unit_name, 'Projector HD');

	const invoiced = await ok('POST', `/rentals/${rental.id}/invoice`);
	const invoice = await ok('GET', `/invoices/${invoiced.invoice.id}`);
	assert.equal(invoice.items[0].product_id, product.id);

	// The product cannot be deleted while it is rented out
	await fails('DELETE', `/products/${product.id}`, undefined, 400, /in use/);
});

test('naming an item creates its product, or takes the one of that name', async () => {
	const created = await ok('POST', '/rentals/units', item({ name: 'Folding chair' }));
	assert.equal((await ok('GET', `/products/${created.product_id}`)).name, 'Folding chair');

	const existing = await ok('POST', '/products', { type: 'product', name: 'Sound system', price: 1 });
	assert.equal((await ok('POST', '/rentals/units', item({ name: 'sound system' }))).product_id, existing.id);
});

test('the upgrade links items that have no product', async () => {
	const existing = await ok('POST', '/products', { type: 'product', name: 'Old generator', price: 1 });
	const [matching, alone] = await db
		.insert(RentalUnitsTable)
		.values([{ name: 'Old Generator' }, { name: 'Old scaffold' }])
		.returning();

	await db.transaction((tx) => upgrade(tx));
	await db.transaction((tx) => upgrade(tx));

	const productOf = async (id: string) => (await db.select().from(RentalUnitsTable).where(eq(RentalUnitsTable.id, id)))[0].product_id;
	assert.equal(await productOf(matching.id), existing.id);
	assert.equal((await ok('GET', `/products/${await productOf(alone.id)}`)).name, 'Old scaffold');
});

test('the upgrade moves an item description to a product without one', async () => {
	const bare = await ok('POST', '/products', { type: 'product', name: 'Bare ladder', price: 1 });
	const described = await ok('POST', '/products', { type: 'product', name: 'Described ladder', price: 1, description: 'From the product' });
	await db.insert(RentalUnitsTable).values([
		{ product_id: bare.id, description: 'From the item' },
		{ product_id: described.id, description: 'From the item' },
	]);

	await db.transaction((tx) => moveDescriptions(tx));

	assert.equal((await ok('GET', `/products/${bare.id}`)).description, 'From the item');
	assert.equal((await ok('GET', `/products/${described.id}`)).description, 'From the product');
});
