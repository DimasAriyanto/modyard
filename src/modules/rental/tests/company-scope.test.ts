import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { call, createUser, daysFromToday, ok } from '../../../../tests/helpers';

const PERMISSIONS = ['menu.rental.view', 'menu.rental.manage', 'menu.contact.manage'];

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
	const [a, b] = [await ok('POST', '/companies', { code: 'RNT-N', name: 'North' }), await ok('POST', '/companies', { code: 'RNT-S', name: 'South' })];
	const [userN, userS] = [await createUser('RNT-north', PERMISSIONS), await createUser('RNT-south', PERMISSIONS)];
	await ok('PUT', `/companies/${a.id}/users`, { users: [{ user_id: userN.id }] });
	await ok('PUT', `/companies/${b.id}/users`, { users: [{ user_id: userS.id }] });
	north = { user: userN, headers: { 'x-company': a.id } };
	south = { user: userS, headers: { 'x-company': b.id } };
});

test('rentals and units follow the company, shared units are open to all', async () => {
	const northId = north.headers['x-company'];
	const own = await asOk(north, 'POST', '/rentals/units', { name: 'North tent', daily_rate: 1000, quantity: 2, is_active: true, company_id: northId });
	const shared = await asOk(north, 'POST', '/rentals/units', { name: 'Shared tent', daily_rate: 1000, quantity: 2, is_active: true });
	const customer = await asOk(north, 'POST', '/contacts', { name: 'Renter' });
	const booking = (unitId: string) => ({ customer_id: customer.id, unit_id: unitId, quantity: 1, start_date: daysFromToday(2), end_date: daysFromToday(4), daily_rate: 1000 });

	const rental = await asOk(north, 'POST', '/rentals', booking(own.id));
	assert.equal(rental.company_id, northId);

	assert.equal((await as(south, 'GET', `/rentals/${rental.id}`)).status, 404);
	assert.equal((await asOk(south, 'GET', '/rentals')).some((row: { id: string }) => row.id === rental.id), false);
	const southUnits = (await asOk(south, 'GET', '/rentals/units')).map((unit: { id: string }) => unit.id);
	assert.deepEqual([southUnits.includes(own.id), southUnits.includes(shared.id)], [false, true]);

	// South cannot rent North's unit, but can rent the shared one (with a shared customer)
	assert.equal((await as(south, 'POST', '/rentals', booking(own.id))).status, 404);
	const sharedCustomer = await asOk(south, 'POST', '/contacts', { name: 'Shared renter' });
	const southRental = await asOk(south, 'POST', '/rentals', { ...booking(shared.id), customer_id: sharedCustomer.id });
	assert.equal(southRental.company_id, south.headers['x-company']);
});
