import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { call, daysFromToday, fails, ok } from '../../../../tests/helpers';

let customer: { id: string };
const draft = (overrides: object = {}) => ({
	customer_id: customer.id,
	issue_date: daysFromToday(0),
	due_date: daysFromToday(14),
	discount: 0,
	items: [{ name: 'Service', quantity: 1, unit_price: 100000 }],
	...overrides,
});

before(async () => {
	customer = await ok('POST', '/contacts', { name: 'Tax customer' });
});

test('a chosen tax sets the rate, and the invoice keeps the rate when the tax changes later', async () => {
	const tax = await ok('POST', '/taxes', { name: 'Sales tax', rate: 10 });
	const invoice = await ok('POST', '/invoices', draft({ tax_id: tax.id }));
	assert.deepEqual([invoice.tax_id, invoice.tax_rate, invoice.tax_amount, invoice.total], [tax.id, 10, 10000, 110000]);

	await ok('PUT', `/taxes/${tax.id}`, { rate: 20 });
	assert.equal((await ok('GET', `/invoices/${invoice.id}`)).tax_rate, 10);

	// Saving the draft again with the same tax takes the new rate
	const again = await ok('PUT', `/invoices/${invoice.id}`, draft({ tax_id: tax.id }));
	assert.equal(again.tax_rate, 20);
});

test('a plain rate still works, and clears the chosen tax', async () => {
	const tax = await ok('POST', '/taxes', { name: 'Chosen', rate: 5 });
	const invoice = await ok('POST', '/invoices', draft({ tax_id: tax.id }));
	const custom = await ok('PUT', `/invoices/${invoice.id}`, draft({ tax_id: null, tax_rate: 7 }));
	assert.deepEqual([custom.tax_id, custom.tax_rate], [null, 7]);
	assert.equal((await ok('POST', '/invoices', draft())).tax_rate, 0);
});

test('an unknown, inactive or foreign tax is refused', async () => {
	await fails('POST', '/invoices', draft({ tax_id: '00000000-0000-4000-8000-000000000000' }), 404, /Tax/);

	const inactive = await ok('POST', '/taxes', { name: 'Retired', rate: 3, is_active: false });
	await fails('POST', '/invoices', draft({ tax_id: inactive.id }), 400, /inactive|active/i);

	const other = await ok('POST', '/companies', { code: 'TX-INV', name: 'Other' });
	const foreign = await ok('POST', '/taxes', { name: 'Other only', rate: 4, company_id: other.id });
	const res = await call('POST', '/invoices', draft({ tax_id: foreign.id }));
	assert.ok(res.status >= 400, res.text);
});

test('deleting a tax keeps the rate on its invoices', async () => {
	const tax = await ok('POST', '/taxes', { name: 'Short lived', rate: 8 });
	const invoice = await ok('POST', '/invoices', draft({ tax_id: tax.id }));
	await ok('DELETE', `/taxes/${tax.id}`);

	const kept = await ok('GET', `/invoices/${invoice.id}`);
	assert.deepEqual([kept.tax_id, kept.tax_rate], [null, 8]);
});

test('the invoice form can list the active taxes', async () => {
	const tax = await ok('POST', '/taxes', { name: 'Listed', rate: 2, is_default: true });
	const options = await ok('GET', '/invoices/lookup/taxes');
	assert.equal(options[0].id, tax.id);
});
