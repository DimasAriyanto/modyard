import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { WEEKDAYS } from '@/contracts';
import { call, createUser, daysFromToday, ok } from '../../../../tests/helpers';

const PERMISSIONS = ['menu.appointment.view', 'menu.appointment.manage', 'menu.contact.manage', 'menu.product.manage'];
const hours = WEEKDAYS.map((day) => ({ day, is_closed: false, open_time: '08:00', close_time: '20:00' }));

type TActor = { user: Awaited<ReturnType<typeof createUser>>; headers: Record<string, string> };

let north: TActor;
let south: TActor;
const as = (actor: TActor, method: string, path: string, body?: unknown) => call(method, path, body, actor.user, actor.headers);
const asOk = async (actor: TActor, method: string, path: string, body?: unknown) => {
	const response = await as(actor, method, path, body);
	assert.ok(response.status === 200 || response.status === 201, JSON.stringify(response.data));
	return response.data;
};

before(async () => {
	const [a, b] = [await ok('POST', '/companies', { code: 'APT-N', name: 'North' }), await ok('POST', '/companies', { code: 'APT-S', name: 'South' })];
	const [userN, userS] = [await createUser('APT-north', PERMISSIONS), await createUser('APT-south', PERMISSIONS)];
	await ok('PUT', `/companies/${a.id}/users`, { users: [{ user_id: userN.id }] });
	await ok('PUT', `/companies/${b.id}/users`, { users: [{ user_id: userS.id }] });
	north = { user: userN, headers: { 'x-company': a.id } };
	south = { user: userS, headers: { 'x-company': b.id } };
});

test('appointments and resources follow the company', async () => {
	const northId = north.headers['x-company'];
	const own = await asOk(north, 'POST', '/appointments/resources', { name: 'North chair', hours, is_active: true, company_id: northId });
	const shared = await asOk(north, 'POST', '/appointments/resources', { name: 'Shared room', hours, is_active: true });
	const customer = await asOk(north, 'POST', '/contacts', { name: 'Client' });
	const booking = (resourceId: string, customerId: string) => ({
		customer_id: customerId,
		resource_id: resourceId,
		service_name: 'Visit',
		price: 1000,
		date: daysFromToday(2),
		start_time: '09:00',
		duration_minutes: 60,
	});

	const appointment = await asOk(north, 'POST', '/appointments', booking(own.id, customer.id));
	assert.equal(appointment.company_id, northId);

	assert.equal((await as(south, 'GET', `/appointments/${appointment.id}`)).status, 404);
	assert.equal((await asOk(south, 'GET', '/appointments')).some((row: { id: string }) => row.id === appointment.id), false);
	const southResources = (await asOk(south, 'GET', '/appointments/resources')).map((resource: { id: string }) => resource.id);
	assert.deepEqual([southResources.includes(own.id), southResources.includes(shared.id)], [false, true]);

	assert.equal((await as(south, 'POST', '/appointments', booking(own.id, customer.id))).status, 404);
	const sharedCustomer = await asOk(south, 'POST', '/contacts', { name: 'Shared client' });
	const southAppointment = await asOk(south, 'POST', '/appointments', booking(shared.id, sharedCustomer.id));
	assert.equal(southAppointment.company_id, south.headers['x-company']);
});
