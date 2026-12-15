import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable } from '@/server/databases/schemas';
import { daysFromToday, ok } from '../../../../tests/helpers';

test('a payment and what it did to its invoice are logged, and so is voiding it', async () => {
	const customer = await ok('POST', '/contacts', { name: 'Payer audit' });
	const invoice = await ok('POST', '/invoices', {
		customer_id: customer.id,
		issue_date: daysFromToday(0),
		discount: 0,
		tax_rate: 0,
		items: [{ name: 'Service', quantity: 1, unit_price: 1000 }],
	});
	await ok('POST', `/invoices/${invoice.id}/actions`, { action: 'issue' });
	const payment = await ok('POST', '/payments', { invoice_id: invoice.id, amount: 1000, paid_on: daysFromToday(0), method: 'cash' });
	await ok('POST', `/payments/${payment.id}/void`, { reason: 'Mistake' });

	const logOf = (entity: string, id: string) =>
		db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, entity), eq(AuditLogsTable.entity_id, id))).orderBy(asc(AuditLogsTable.id));

	assert.deepEqual((await logOf('payment', payment.id)).map((row) => row.action), ['create', 'void']);
	assert.equal(((await logOf('payment', payment.id))[0].changes as { amount: number }).amount, 1000);
	// Paying settled the invoice, and voiding the payment reopened it
	assert.deepEqual((await logOf('invoice', invoice.id)).map((row) => row.action), ['create', 'issued', 'paid', 'issued']);
});
