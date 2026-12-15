import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { WEEKDAYS } from '@/contracts';
import { call, createUser, daysFromToday, fails, ok, today } from '../../../../tests/helpers';

const FUTURE = daysFromToday(3);
const CLOSED = daysFromToday(4);
const weekday = (date: string) => WEEKDAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
const week = (closed?: string, open_time = '08:00', close_time = '20:00') =>
	WEEKDAYS.map((day) => ({ day, is_closed: day === closed, open_time, close_time }));

let customer: { id: string };
let service: { id: string };
let chair: { id: string };
let room: { id: string };

const booking = (overrides: object = {}) => ({
	customer_id: customer.id,
	resource_id: chair.id,
	product_id: service.id,
	service_name: 'Potong rambut',
	price: 75000,
	date: FUTURE,
	start_time: '09:00',
	duration_minutes: 60,
	...overrides,
});
const book = (overrides: object = {}) => ok('POST', '/appointments', booking(overrides));
const act = (id: string, action: string) => ok('POST', `/appointments/${id}/actions`, { action });
const newResource = (name: string, overrides: object = {}) =>
	ok('POST', '/appointments/resources', { name, hours: week(weekday(CLOSED)), is_active: true, ...overrides });

before(async () => {
	customer = await ok('POST', '/contacts', { name: 'Budi' });
	service = await ok('POST', '/products', { type: 'service', name: 'Potong rambut', price: 75000 });
	chair = await newResource('Kursi 1');
	room = await newResource('Ruang', { hours: week(undefined, '00:00', '23:59') });
});

test('resources are validated', async () => {
	const backwards = [{ day: 'monday', is_closed: false, open_time: '10:00', close_time: '09:00' }];
	await fails('POST', '/appointments/resources', { name: 'X', hours: backwards, is_active: true }, 400, /opening time earlier/);
	await fails('POST', '/appointments/resources', { name: 'Kursi 1', hours: week(), is_active: true }, 400, /already exists/);
});

test('a client cannot set status or id', async () => {
	const appointment = await book({ start_time: '08:00', status: 'completed', invoice_id: customer.id });
	assert.equal(appointment.status, 'pending');
	assert.equal(appointment.end_time, '09:00');
	assert.equal(appointment.invoice, null);
});

test('bookings of one resource cannot overlap, touching ones can', async () => {
	await book();
	for (const [start_time, duration_minutes] of [['09:00', 60], ['09:30', 15], ['08:30', 45]] as const) {
		await fails('POST', '/appointments', booking({ start_time, duration_minutes }), 400, /already booked/);
	}
	const next = await book({ start_time: '10:00' });
	await book({ resource_id: room.id });
	await fails('PUT', `/appointments/${next.id}`, booking({ start_time: '09:30' }), 400, /already booked/);
	assert.equal((await ok('PUT', `/appointments/${next.id}`, booking({ start_time: '10:00', duration_minutes: 90 }))).end_time, '11:30');
});

test('opening hours and dates are enforced', async () => {
	await fails('POST', '/appointments', booking({ start_time: '07:30' }), 400, /only open from/);
	await fails('POST', '/appointments', booking({ start_time: '19:30' }), 400, /only open from/);
	await fails('POST', '/appointments', booking({ date: CLOSED }), 400, /closed on this day/);
	await fails('POST', '/appointments', booking({ date: daysFromToday(-1) }), 400, /in the past/);
	await fails('POST', '/appointments', booking({ start_time: '23:30' }), 400, /end on the day/);
});

test('only one of many simultaneous bookings wins', async () => {
	const results = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/appointments', booking({ start_time: '14:00' }))));
	assert.equal(results.filter((res) => res.status === 201).length, 1);
});

test('cancelling frees the slot', async () => {
	const appointment = await book({ start_time: '16:00' });
	await fails('POST', `/appointments/${appointment.id}/actions`, { action: 'complete' }, 400, /Only confirmed/);
	await act(appointment.id, 'confirm');
	await fails('POST', `/appointments/${appointment.id}/actions`, { action: 'complete' }, 400, /not taken place/);
	await act(appointment.id, 'cancel');
	await fails('PUT', `/appointments/${appointment.id}`, booking(), 400, /Only pending or confirmed/);
	await book({ start_time: '16:00' });
});

test('a no-show gives up its slot', async () => {
	const slot = { resource_id: room.id, date: today(), start_time: '12:00' };
	const first = await book(slot);
	await act(first.id, 'confirm');
	await act(first.id, 'no_show');
	const walkIn = await book(slot);
	await fails('POST', `/appointments/${first.id}/actions`, { action: 'reopen' }, 400, /already booked/);
	await act(walkIn.id, 'cancel');
	await act(first.id, 'reopen');
	assert.equal((await act(first.id, 'complete')).status, 'completed');
});

test('an appointment has one live invoice', async () => {
	const appointment = await book({ start_time: '18:00' });
	const results = await Promise.all(Array.from({ length: 4 }, () => call('POST', `/appointments/${appointment.id}/invoice`)));
	assert.equal(results.filter((res) => res.status === 201).length, 1);

	const { invoice } = await ok('GET', `/appointments/${appointment.id}`);
	assert.equal((await ok('GET', `/invoices/${invoice.id}`)).total, 75000);
	await ok('DELETE', `/invoices/${invoice.id}`);
	assert.equal((await ok('GET', `/appointments/${appointment.id}`)).invoice, null);

	await act(appointment.id, 'cancel');
	await fails('POST', `/appointments/${appointment.id}/invoice`, undefined, 400, /cancelled/);
});

test('the schedule shows a day in order, without cancelled bookings', async () => {
	const schedule = await ok('GET', `/appointments/schedule?date=${FUTURE}`);
	const starts = schedule.appointments.map((appointment: { start_time: string }) => appointment.start_time);
	assert.deepEqual(starts, [...starts].sort());
	assert.ok(schedule.appointments.every((appointment: { status: string }) => appointment.status !== 'cancelled'));
	assert.equal((await ok('GET', `/appointments/schedule?date=${CLOSED}`)).resources[0].opening, null);
});

test('used resources are deactivated, not deleted', async () => {
	await fails('DELETE', `/appointments/resources/${chair.id}`, undefined, 400, /Deactivate it instead/);
	const spare = await newResource('Cadangan', { is_active: false });
	await fails('POST', '/appointments', booking({ resource_id: spare.id }), 400, /inactive/);
	await ok('DELETE', `/appointments/resources/${spare.id}`);
});

test('invoicing needs invoice permission too', async () => {
	const desk = await createUser('front-desk', ['menu.appointment.view', 'menu.appointment.manage']);
	const appointment = await book({ start_time: '19:00' });
	assert.equal((await call('GET', '/appointments', undefined, desk)).status, 200);
	assert.equal((await call('POST', `/appointments/${appointment.id}/invoice`, undefined, desk)).status, 403);
});
