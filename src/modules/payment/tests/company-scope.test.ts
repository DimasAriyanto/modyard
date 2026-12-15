import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { call, createUser, daysFromToday, ok } from '../../../../tests/helpers';

const PERMISSIONS = ['menu.invoice.view', 'menu.invoice.manage', 'menu.contact.manage', 'menu.payment.view', 'menu.payment.manage'];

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
	const [a, b] = [await ok('POST', '/companies', { code: 'PAY-N', name: 'North' }), await ok('POST', '/companies', { code: 'PAY-S', name: 'South' })];
	const [userN, userS] = [await createUser('PAY-north', PERMISSIONS), await createUser('PAY-south', PERMISSIONS)];
	await ok('PUT', `/companies/${a.id}/users`, { users: [{ user_id: userN.id }] });
	await ok('PUT', `/companies/${b.id}/users`, { users: [{ user_id: userS.id }] });
	north = { user: userN, headers: { 'x-company': a.id } };
	south = { user: userS, headers: { 'x-company': b.id } };
});

test('a payment belongs to the company of its invoice', async () => {
	const customer = await asOk(north, 'POST', '/contacts', { name: 'Payer' });
	const invoice = await asOk(north, 'POST', '/invoices', {
		customer_id: customer.id,
		issue_date: daysFromToday(0),
		discount: 0,
		tax_rate: 0,
		items: [{ name: 'Service', quantity: 1, unit_price: 1000 }],
	});
	await asOk(north, 'POST', `/invoices/${invoice.id}/actions`, { action: 'issue' });
	const body = { invoice_id: invoice.id, amount: 400, paid_on: daysFromToday(0), method: 'cash' };

	// Another company can neither pay it nor see what was paid
	assert.equal((await as(south, 'POST', '/payments', body)).status, 404);
	const payment = await asOk(north, 'POST', '/payments', body);
	assert.equal((await as(south, 'GET', `/payments/${payment.id}`)).status, 404);
	assert.equal((await asOk(south, 'GET', '/payments')).some((row: { id: string }) => row.id === payment.id), false);
	assert.equal((await asOk(north, 'GET', '/payments')).some((row: { id: string }) => row.id === payment.id), true);
});
