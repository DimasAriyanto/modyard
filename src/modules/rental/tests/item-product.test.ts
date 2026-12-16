import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { daysFromToday, fails, ok } from '../../../../tests/helpers';
import { RentalUnitsTable } from '../server/schema';
import upgrade from '../upgrades/2';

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

	// Deleting the product keeps the item, with the last name it was saved with
	await ok('DELETE', `/products/${product.id}`);
	const [kept] = (await ok('GET', '/rentals/units')).filter((row: { id: string }) => row.id === unit.id);
	assert.deepEqual([kept.name, kept.product_id], ['Projector', null]);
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
