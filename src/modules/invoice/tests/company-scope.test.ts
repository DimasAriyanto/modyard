import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { call, createUser, daysFromToday, fails, ok } from '../../../../tests/helpers';

const PERMISSIONS = ['menu.invoice.view', 'menu.invoice.manage', 'menu.contact.view', 'menu.contact.manage', 'menu.product.view', 'menu.product.manage'];
type TActor = { user: Awaited<ReturnType<typeof createUser>>; headers: Record<string, string> };

let north: TActor;
let south: TActor;
const as = (actor: TActor, method: string, path: string, body?: unknown) => call(method, path, body, actor.user, actor.headers);
const asOk = async (actor: TActor, method: string, path: string, body?: unknown) => {
	const response = await as(actor, method, path, body);
	assert.ok(response.status === 200 || response.status === 201, JSON.stringify(response.data));
	return response.data;
};
const draft = (customerId: string, overrides: object = {}) => ({
	customer_id: customerId,
	issue_date: daysFromToday(0),
	discount: 0,
	tax_rate: 0,
	items: [{ name: 'Service', quantity: 1, unit_price: 1000 }],
	...overrides,
});

before(async () => {
	const [a, b] = [await ok('POST', '/companies', { code: 'SC-N', name: 'North' }), await ok('POST', '/companies', { code: 'SC-S', name: 'South' })];
	const [userN, userS] = [await createUser('scope-north', PERMISSIONS), await createUser('scope-south', PERMISSIONS)];
	await ok('PUT', `/companies/${a.id}/users`, { users: [{ user_id: userN.id }] });
	await ok('PUT', `/companies/${b.id}/users`, { users: [{ user_id: userS.id }] });
	north = { user: userN, headers: { 'x-company': a.id } };
	south = { user: userS, headers: { 'x-company': b.id } };
});

test('invoices, contacts and products belong to the company they were made in', async () => {
	const customer = await asOk(north, 'POST', '/contacts', { name: 'North customer', company_id: north.headers['x-company'] });
	const product = await asOk(north, 'POST', '/products', { type: 'service', name: 'North service', price: 1000, company_id: north.headers['x-company'] });
	const invoice = await asOk(north, 'POST', '/invoices', draft(customer.id));
	assert.equal(invoice.company_id, north.headers['x-company']);

	// The other company sees none of it
	assert.equal((await asOk(south, 'GET', '/invoices')).some((row: { id: string }) => row.id === invoice.id), false);
	assert.equal((await as(south, 'GET', `/invoices/${invoice.id}`)).status, 404);
	assert.equal((await as(south, 'GET', `/contacts/${customer.id}`)).status, 404);
	assert.equal((await as(south, 'GET', `/products/${product.id}`)).status, 404);
	assert.equal((await asOk(south, 'GET', '/contacts')).some((row: { id: string }) => row.id === customer.id), false);

	// ...and cannot build on it
	const response = await as(south, 'POST', '/invoices', draft(customer.id));
	assert.ok(response.status >= 400, 'South must not invoice a North customer');
});

test('shared contacts and products can be used from every company', async () => {
	const shared = await asOk(north, 'POST', '/contacts', { name: 'Shared customer' });
	assert.equal(shared.company_id, null);
	const invoice = await asOk(south, 'POST', '/invoices', draft(shared.id));
	assert.equal(invoice.company_id, south.headers['x-company']);
	assert.equal((await as(south, 'GET', `/contacts/${shared.id}`)).status, 200);
});

test('a company that does not exist is refused', async () => {
	await fails('POST', '/contacts', { name: 'Nobody', company_id: '00000000-0000-4000-8000-000000000000' }, 404, /Company/);
});
