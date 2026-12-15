import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { call, createUser, daysFromToday, fails, ok, today } from '../../../../tests/helpers';
import { RentalsTable } from '../server/schema';

let customer: { id: string };

const newUnit = (name: string, quantity: number, daily_rate = 100000) =>
	ok('POST', '/rentals/units', { name, daily_rate, quantity, is_active: true });

const booking = (unit: { id: string }, from: number, to: number, overrides: object = {}) => ({
	customer_id: customer.id,
	unit_id: unit.id,
	quantity: 1,
	start_date: daysFromToday(from),
	end_date: daysFromToday(to),
	daily_rate: 100000,
	...overrides,
});
const act = (id: string, action: string) => ok('POST', `/rentals/${id}/actions`, { action });
const handOver = async (id: string) => {
	await act(id, 'confirm');
	return act(id, 'pickup');
};
/** The API refuses past dates, so late rentals are made by moving them in the database */
const move = (id: string, from: number, to: number) =>
	db.update(RentalsTable).set({ start_date: daysFromToday(from), end_date: daysFromToday(to) }).where(eq(RentalsTable.id, id));

before(async () => {
	customer = await ok('POST', '/contacts', { name: 'Sari' });
});

test('days, total and protected fields', async () => {
	const unit = await newUnit('Tenda', 3);
	const rental = await ok('POST', '/rentals', booking(unit, 5, 8, { quantity: 2, status: 'returned', returned_on: today() }));
	assert.equal(rental.status, 'pending');
	assert.equal(rental.returned_on, null);
	assert.equal(rental.days, 3);
	assert.equal(rental.total, 600000);
});

test('stock is counted day by day, and the return day is free again', async () => {
	const unit = await newUnit('Mobil', 2);
	await ok('POST', '/rentals', booking(unit, 5, 7));
	await ok('POST', '/rentals', booking(unit, 7, 9));
	// The two above never overlap, so one more fits across both
	await ok('POST', '/rentals', booking(unit, 5, 9));
	await fails('POST', '/rentals', booking(unit, 6, 8), 400, /fully booked/);
	await ok('POST', '/rentals', booking(unit, 9, 10, { quantity: 2 }));

	const { free } = await ok('GET', `/rentals/free-stock?unit_id=${unit.id}&start=${daysFromToday(5)}&end=${daysFromToday(9)}`);
	assert.equal(free, 0);
});

test('invalid bookings are rejected', async () => {
	const unit = await newUnit('Kursi', 1);
	await fails('POST', '/rentals', booking(unit, -1, 2), 400, /in the past/);
	await fails('POST', '/rentals', booking(unit, 3, 3), 400, /after the start date/);
	await fails('POST', '/rentals', booking(unit, 1, 500), 400, /longer than 365/);
	await fails('POST', '/rentals', booking(unit, 1, 2, { quantity: 2 }), 400, /Only 1 of/);
});

test('simultaneous bookings cannot oversell', async () => {
	const unit = await newUnit('Perahu', 2);
	const results = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/rentals', booking(unit, 2, 4))));
	assert.equal(results.filter((res) => res.status === 201).length, 2);
});

test('stock cannot drop below what is booked, and old rates stay', async () => {
	const unit = await newUnit('Meja', 2);
	const rental = await ok('POST', '/rentals', booking(unit, 2, 4, { quantity: 2 }));
	await fails('PUT', `/rentals/units/${unit.id}`, { name: 'Meja', daily_rate: 1, quantity: 1, is_active: true }, 400, /need 2/);
	await ok('PUT', `/rentals/units/${unit.id}`, { name: 'Meja', daily_rate: 999, quantity: 3, is_active: true });
	assert.equal((await ok('GET', `/rentals/${rental.id}`)).daily_rate, 100000);
});

test('while out, a rental can only be extended into free dates', async () => {
	const unit = await newUnit('Genset', 1);
	const rental = await ok('POST', '/rentals', booking(unit, 0, 2));
	await fails('POST', `/rentals/${rental.id}/actions`, { action: 'pickup' }, 400, /Only confirmed/);
	await handOver(rental.id);
	await fails('PUT', `/rentals/${rental.id}`, booking(unit, 0, 2, { quantity: 2 }), 400, /only its return date/);
	await ok('PUT', `/rentals/${rental.id}`, booking(unit, 0, 3));
	await ok('POST', '/rentals', booking(unit, 4, 6));
	await fails('PUT', `/rentals/${rental.id}`, booking(unit, 0, 5), 400, /fully booked/);
});

test('an overdue unit is not available until it is back', async () => {
	const unit = await newUnit('Kamera', 1);
	const late = await ok('POST', '/rentals', booking(unit, 0, 1));
	await handOver(late.id);
	await move(late.id, -4, -2);

	assert.equal((await ok('GET', `/rentals/${late.id}`)).late_days, 2);
	await fails('POST', '/rentals', booking(unit, 0, 1), 400, /fully booked/);
	const next = await ok('POST', '/rentals', booking(unit, 1, 3));
	const grid = await ok('GET', '/rentals/availability');
	assert.deepEqual(grid.units.find((row: { id: string }) => row.id === unit.id).free.slice(0, 4), [0, 0, 0, 1]);

	await move(next.id, 0, 2);
	await act(next.id, 'confirm');
	await fails('POST', `/rentals/${next.id}/actions`, { action: 'pickup' }, 400, /still out/);
	const returned = await act(late.id, 'return');
	assert.equal(returned.late_days, 2);
	await act(next.id, 'pickup');
});

test('a late return is invoiced as its own line, once', async () => {
	const unit = await newUnit('Proyektor', 1);
	const rental = await ok('POST', '/rentals', booking(unit, 0, 1));
	await handOver(rental.id);
	await move(rental.id, -4, -2);
	await act(rental.id, 'return');

	const results = await Promise.all(Array.from({ length: 4 }, () => call('POST', `/rentals/${rental.id}/invoice`)));
	assert.equal(results.filter((res) => res.status === 201).length, 1);
	const { invoice } = await ok('GET', `/rentals/${rental.id}`);
	const detail = await ok('GET', `/invoices/${invoice.id}`);
	assert.equal(detail.items.length, 2);
	assert.equal(detail.total, 400000);
});

test('a past return date blocks handing over', async () => {
	const unit = await newUnit('Sepeda', 1);
	const rental = await ok('POST', '/rentals', booking(unit, 0, 1));
	await act(rental.id, 'confirm');
	await move(rental.id, -3, -1);
	await fails('POST', `/rentals/${rental.id}/actions`, { action: 'pickup' }, 400, /return date has passed/);
});

test('used units are not deleted, and permissions apply', async () => {
	const unit = await newUnit('Sofa', 1);
	await ok('POST', '/rentals', booking(unit, 1, 2));
	await fails('DELETE', `/rentals/units/${unit.id}`, undefined, 400, /Deactivate it instead/);
	const viewer = await createUser('rental-viewer', ['menu.rental.view']);
	assert.equal((await call('GET', '/rentals', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/rentals', booking(unit, 5, 6), viewer)).status, 403);
});
