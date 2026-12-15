import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sql } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { call, createUser, fails, ok } from '../../../../tests/helpers';
import { findCustomer } from '../server/public';
import upgradeToTwo from '../upgrades/2';

test('create, normalise and search', async () => {
	const contact = await ok('POST', '/contacts', { name: ' Budi ', email: 'Budi@Mail.test', phone: '', company: 'PT A' });
	assert.equal(contact.name, 'Budi');
	assert.equal(contact.email, 'budi@mail.test');
	assert.equal(contact.phone, null);

	assert.equal((await ok('GET', '/contacts?search=pt%20a')).length, 1);
	await fails('POST', '/contacts', { name: 'Lain', email: 'budi@mail.test' }, 400, /already/i);
});

test('several contacts may have no email', async () => {
	await ok('POST', '/contacts', { name: 'Satu', email: '' });
	await ok('POST', '/contacts', { name: 'Dua', email: '' });
});

test('update clears a field, delete removes', async () => {
	const contact = await ok('POST', '/contacts', { name: 'Hapus', company: 'X' });
	assert.equal((await ok('PUT', `/contacts/${contact.id}`, { company: '' })).company, null);
	await ok('DELETE', `/contacts/${contact.id}`);
	assert.equal((await call('GET', `/contacts/${contact.id}`)).status, 404);
});

test('permissions', async () => {
	const viewer = await createUser('contact-viewer', ['menu.contact.view']);
	assert.equal((await call('GET', '/contacts', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/contacts', { name: 'X' }, viewer)).status, 403);
});

test('a contact is a customer, a supplier or both', async () => {
	const customer = await ok('POST', '/contacts', { name: 'Only Customer' });
	const supplier = await ok('POST', '/contacts', { name: 'Only Supplier', is_customer: false, is_supplier: true });
	const both = await ok('POST', '/contacts', { name: 'Both', is_supplier: true });
	assert.deepEqual([customer.is_customer, customer.is_supplier], [true, false]);

	const names = async (role: string) => (await ok('GET', `/contacts?role=${role}&limit=100`)).map((contact: { name: string }) => contact.name);
	assert.ok((await names('customer')).includes('Only Customer') && !(await names('customer')).includes('Only Supplier'));
	assert.ok((await names('supplier')).includes('Only Supplier') && !(await names('supplier')).includes('Only Customer'));
	assert.ok((await names('customer')).includes('Both') && (await names('supplier')).includes('Both'));

	// Sales documents accept customers only
	assert.ok(await findCustomer(both.id));
	assert.equal(await findCustomer(supplier.id), undefined);
});

test('the upgrade to version 2 keeps the access roles had to customers', async () => {
	await db.execute(sql`INSERT INTO permissions (name) VALUES ('menu.customer.view'), ('menu.customer.manage') ON CONFLICT DO NOTHING`);
	const [role] = await db.execute<{ id: string }>(sql`INSERT INTO roles (name) VALUES ('legacy-sales') RETURNING id`);
	await db.execute(sql`
		INSERT INTO permission_role_links (permission_id, role_id)
		SELECT id, ${role.id} FROM permissions WHERE name = 'menu.customer.view'
	`);

	await db.transaction((tx) => upgradeToTwo(tx));
	await db.transaction((tx) => upgradeToTwo(tx)); // running it again changes nothing

	const names = async () =>
		(await db.execute<{ name: string }>(sql`
			SELECT p.name FROM permission_role_links l JOIN permissions p ON p.id = l.permission_id WHERE l.role_id = ${role.id}
		`)).map((row) => row.name);
	assert.deepEqual(await names(), ['menu.contact.view']);
	assert.equal((await db.execute(sql`SELECT 1 FROM permissions WHERE name LIKE 'menu.customer.%'`)).length, 0);
});
