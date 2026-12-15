import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { call, createUser, daysFromToday, fails, ok } from '../../../../tests/helpers';
import { invoiceStatusChanged } from '../../invoice/server/public';

let customer: { id: string };

async function issuedInvoice(total: number) {
	const invoice = await ok('POST', '/invoices', {
		customer_id: customer.id,
		issue_date: daysFromToday(0),
		discount: 0,
		tax_rate: 0,
		items: [{ name: 'Jasa', quantity: 1, unit_price: total }],
	});

	return ok('POST', `/invoices/${invoice.id}/actions`, { action: 'issue' });
}

const payment = (invoice_id: string, amount: number) => ({ invoice_id, amount, paid_on: daysFromToday(0), method: 'cash' });
const invoiceNow = (id: string) => ok('GET', `/invoices/${id}`);

before(async () => {
	customer = await ok('POST', '/contacts', { name: 'Pelanggan' });
});

test('installments settle an invoice', async () => {
	const invoice = await issuedInvoice(100000);
	const first = await ok('POST', '/payments', payment(invoice.id, 40000));
	assert.match(first.number, /^RCP-\d{4}-\d{4}$/);
	assert.equal((await invoiceNow(invoice.id)).status, 'issued');
	await ok('POST', '/payments', payment(invoice.id, 60000));
	const paid = await invoiceNow(invoice.id);
	assert.equal(paid.status, 'paid');
	assert.equal(paid.paid_amount, 100000);
});

test('amounts are checked', async () => {
	const invoice = await issuedInvoice(100000);
	await fails('POST', '/payments', payment(invoice.id, 100001), 400, /more than the balance/);
	await fails('POST', '/payments', payment(invoice.id, 0), 400, /greater than 0/);
	await fails('POST', '/payments', payment(invoice.id, 10.5), 400, /decimals/);
	await fails('POST', '/payments', { ...payment(invoice.id, 1000), paid_on: daysFromToday(5) }, 400, /future/);
});

test('voiding a payment reopens the invoice, once', async () => {
	const invoice = await issuedInvoice(50000);
	const receipt = await ok('POST', '/payments', payment(invoice.id, 50000));
	await ok('POST', `/payments/${receipt.id}/void`, { reason: 'salah input' });
	assert.equal((await invoiceNow(invoice.id)).status, 'issued');
	await fails('POST', `/payments/${receipt.id}/void`, { reason: 'lagi' }, 400, /already voided/);
});

test('the invoice follows its payments', async () => {
	const invoice = await issuedInvoice(70000);
	await ok('POST', '/payments', payment(invoice.id, 10000));
	await fails('POST', `/invoices/${invoice.id}/actions`, { action: 'pay' }, 400, /Record a payment/);
	await fails('POST', `/invoices/${invoice.id}/actions`, { action: 'void' }, 400, /has payments/);
});

test('simultaneous payments cannot exceed the total', async () => {
	const invoice = await issuedInvoice(100000);
	const results = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/payments', payment(invoice.id, 40000))));
	assert.equal(results.filter((res) => res.status === 201).length, 2);
	assert.equal((await invoiceNow(invoice.id)).paid_amount, 80000);
});

test('the summary counts money received this month', async () => {
	const before = await ok('GET', '/payments/summary');
	const invoice = await issuedInvoice(30000);
	const receipt = await ok('POST', '/payments', payment(invoice.id, 30000));
	assert.equal((await ok('GET', '/payments/summary')).received.amount, before.received.amount + 30000);
	await ok('POST', `/payments/${receipt.id}/void`, { reason: 'batal' });
	assert.equal((await ok('GET', '/payments/summary')).received.amount, before.received.amount);
});

test('permissions', async () => {
	const viewer = await createUser('payment-viewer', ['menu.payment.view']);
	assert.equal((await call('GET', '/payments', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/payments', {}, viewer)).status, 403);
});

test('paying and voiding a payment announce the invoice status', async () => {
	const invoice = await issuedInvoice(30000);
	const heard: string[] = [];
	const stop = invoiceStatusChanged.on('test', (_, { from, invoice }) => heard.push(`${from}>${invoice.status}`));
	await ok('POST', '/payments', payment(invoice.id, 10000));
	const last = await ok('POST', '/payments', payment(invoice.id, 20000));
	await ok('POST', `/payments/${last.id}/void`, { reason: 'salah input' });
	stop();
	assert.deepEqual(heard, ['issued>paid', 'paid>issued']);
});
