import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { ConflictError } from '@/server/errors';
import { call, createUser, daysFromToday, fails, ok } from '../../../../tests/helpers';
import { invoiceStatusChanged } from '../server/public';

let customer: { id: string };
const draft = (overrides: object = {}) => ({
	customer_id: customer.id,
	issue_date: daysFromToday(0),
	due_date: daysFromToday(14),
	discount: 0,
	tax_rate: 0,
	items: [{ name: 'Jasa', quantity: 1, unit_price: 100000 }],
	...overrides,
});
const act = (id: string, action: string) => ok('POST', `/invoices/${id}/actions`, { action });

before(async () => {
	customer = await ok('POST', '/contacts', { name: 'Pelanggan' });
});

test('totals are computed by the server and rounded to the currency', async () => {
	const invoice = await ok('POST', '/invoices', draft({
		discount: 10000,
		tax_rate: 11,
		total: 1,
		items: [{ name: 'A', quantity: 1.5, unit_price: 33333 }, { name: 'B', quantity: 2, unit_price: 50000 }],
	}));
	assert.equal(invoice.status, 'draft');
	assert.equal(invoice.number, null);
	assert.equal(invoice.subtotal, 150000);
	assert.equal(invoice.tax_amount, 15400);
	assert.equal(invoice.total, 155400);
});

test('invalid drafts are rejected', async () => {
	await fails('POST', '/invoices', draft({ items: [] }), 400, /at least one item/);
	await fails('POST', '/invoices', draft({ discount: 200000 }), 400, /Discount cannot exceed/);
	await fails('POST', '/invoices', draft({ due_date: daysFromToday(-1) }), 400, /Due date/);
});

test('issuing numbers invoices uniquely, even at the same time', async () => {
	const drafts = [];
	for (let i = 0; i < 6; i++) drafts.push(await ok('POST', '/invoices', draft()));
	const issued = await Promise.all(drafts.map((invoice) => act(invoice.id, 'issue')));
	const numbers = issued.map((invoice) => invoice.number).sort();
	assert.equal(new Set(numbers).size, 6);
	const sequence = numbers.map((number) => Number(number.split('-')[2]));
	assert.deepEqual(sequence, sequence.map((_, index) => sequence[0] + index));
});

test('only drafts can be edited or deleted', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	await ok('PUT', `/invoices/${invoice.id}`, draft({ notes: 'ubah' }));
	await act(invoice.id, 'issue');
	await fails('PUT', `/invoices/${invoice.id}`, draft(), 400, /Only draft/);
	await fails('DELETE', `/invoices/${invoice.id}`, undefined, 400, /Only draft/);
	assert.equal((await act(invoice.id, 'void')).status, 'void');

	const spare = await ok('POST', '/invoices', draft());
	await ok('DELETE', `/invoices/${spare.id}`);
});

test('an issued invoice keeps the customer details it was issued with', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	await act(invoice.id, 'issue');
	await ok('PUT', `/contacts/${customer.id}`, { name: 'Nama Baru' });
	assert.equal((await ok('GET', `/invoices/${invoice.id}`)).customer_name, 'Pelanggan');
});

test('marking paid by hand, unless a module records payments', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	const issued = await act(invoice.id, 'issue');
	if (issued.paid_amount === null) {
		assert.equal((await act(invoice.id, 'pay')).status, 'paid');
		assert.equal((await act(invoice.id, 'unpay')).status, 'issued');
	} else {
		await fails('POST', `/invoices/${invoice.id}/actions`, { action: 'pay' }, 400, /Record a payment/);
	}
});

test('the summary counts overdue invoices', async () => {
	const before = await ok('GET', '/invoices/summary');
	const invoice = await ok('POST', '/invoices', draft({ issue_date: daysFromToday(-20), due_date: daysFromToday(-5) }));
	await act(invoice.id, 'issue');
	const summary = await ok('GET', '/invoices/summary');
	assert.equal(summary.overdue.count, before.overdue.count + 1);
	assert.equal(summary.overdue.amount, before.overdue.amount + 100000);
	assert.equal(summary.overdue_invoices[0].days_overdue, 5);
});

test('permissions', async () => {
	const viewer = await createUser('invoice-viewer', ['menu.invoice.view']);
	assert.equal((await call('GET', '/invoices', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/invoices', draft(), viewer)).status, 403);
});

test('other modules hear of status changes', async () => {
	const heard: string[] = [];
	const stop = invoiceStatusChanged.on('test', (_, { invoice, from }) => heard.push(`${from}>${invoice.status}`));
	const invoice = await ok('POST', '/invoices', draft());
	await act(invoice.id, 'issue');
	await act(invoice.id, 'void');
	stop();
	assert.deepEqual(heard, ['draft>issued', 'issued>void']);
});

test('a listener can refuse a change, which undoes it', async () => {
	const invoice = await ok('POST', '/invoices', draft());
	const stop = invoiceStatusChanged.on('test', () => {
		throw new ConflictError('Not allowed by a listener');
	});
	await fails('POST', `/invoices/${invoice.id}/actions`, { action: 'issue' }, 400, /Not allowed by a listener/);
	stop();
	const after = await ok('GET', `/invoices/${invoice.id}`);
	assert.equal(after.status, 'draft');
	assert.equal(after.number, null);
});
