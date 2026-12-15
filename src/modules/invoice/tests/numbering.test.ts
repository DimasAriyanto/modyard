import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { call, createUser, daysFromToday, ok } from '../../../../tests/helpers';
import upgrade from '../upgrades/2';

const PERMISSIONS = ['menu.invoice.view', 'menu.invoice.manage', 'menu.contact.manage'];
type TActor = { user: Awaited<ReturnType<typeof createUser>>; headers: Record<string, string> };

const as = (actor: TActor, method: string, path: string, body?: unknown) => call(method, path, body, actor.user, actor.headers);
const asOk = async (actor: TActor, method: string, path: string, body?: unknown) => {
	const response = await as(actor, method, path, body);
	assert.ok(response.status === 200 || response.status === 201, JSON.stringify(response.data));
	return response.data;
};
const actorIn = async (name: string, companyId: string): Promise<TActor> => {
	const user = await createUser(name, PERMISSIONS);
	await ok('PUT', `/companies/${companyId}/users`, { users: [{ user_id: user.id }] });
	return { user, headers: { 'x-company': companyId } };
};
const issue = async (actor: TActor, customerId: string, issueDate = daysFromToday(0)) => {
	const invoice = await asOk(actor, 'POST', '/invoices', {
		customer_id: customerId,
		issue_date: issueDate,
		discount: 0,
		tax_rate: 0,
		items: [{ name: 'Service', quantity: 1, unit_price: 1000 }],
	});

	return (await asOk(actor, 'POST', `/invoices/${invoice.id}/actions`, { action: 'issue' })).number as string;
};

let customerId: string;
before(async () => {
	customerId = (await ok('POST', '/contacts', { name: 'Numbered' })).id;
});

test('each company counts its own invoice numbers, in the format it chose', async () => {
	const alpha = await ok('POST', '/companies', { code: 'NA', name: 'Alpha' });
	const beta = await ok('POST', '/companies', { code: 'NB', name: 'Beta', number_formats: { invoice: '{KODE}/INV/{YY}{MM}/{000}' } });
	const [a, b] = [await actorIn('num-alpha', alpha.id), await actorIn('num-beta', beta.id)];

	const date = daysFromToday(0);
	const [year, month] = [date.slice(0, 4), date.slice(5, 7)];
	assert.equal(await issue(a, customerId), `INV-${year}-0001`);
	assert.equal(await issue(a, customerId), `INV-${year}-0002`);
	assert.equal(await issue(b, customerId), `NB/INV/${year.slice(2)}${month}/001`);
	assert.equal(await issue(a, customerId), `INV-${year}-0003`);
});

test('a branch uses its parent\'s format, with its own counter', async () => {
	const head = await ok('POST', '/companies', { code: 'NH', name: 'Head', number_formats: { invoice: '{KODE}-{0000}' } });
	const branch = await ok('POST', '/companies', { code: 'NH-1', name: 'Branch', parent_id: head.id });
	const [h, br] = [await actorIn('num-head', head.id), await actorIn('num-branch', branch.id)];

	assert.equal(await issue(h, customerId), 'NH-0001');
	assert.equal(await issue(br, customerId), 'NH-1-0001');
});

test('numbers stay unique when invoices are issued at the same time', async () => {
	const company = await ok('POST', '/companies', { code: 'NC', name: 'Concurrent' });
	const actor = await actorIn('num-concurrent', company.id);
	const numbers = await Promise.all(Array.from({ length: 5 }, () => issue(actor, customerId)));

	assert.equal(new Set(numbers).size, 5);
});

test('the upgrade continues each company after its own highest number', async () => {
	const company = await ok('POST', '/companies', { code: 'NU', name: 'Upgraded' });
	const actor = await actorIn('num-upgraded', company.id);
	const customer = customerId;
	const Rollback = new Error('rollback');

	const first = await issue(actor, customer);
	await assert.rejects(
		db.transaction(async (tx) => {
			// As if the numbers had been given by the old per-year counter
			await tx.execute(sql`DELETE FROM document_sequences WHERE company_id = ${company.id}`);
			await tx.execute(sql`UPDATE invoices SET number = 'INV-2026-0041' WHERE number = ${first}`);
			await upgrade(tx);
			await upgrade(tx); // a second run changes nothing

			const [row] = await tx.execute<{ last_number: number }>(sql`SELECT last_number FROM document_sequences WHERE company_id = ${company.id} AND doc_type = 'invoice'`);
			assert.equal(row.last_number, 41);
			throw Rollback;
		}),
		Rollback,
	);
});
