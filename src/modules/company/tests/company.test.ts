import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { RolesTable } from '@/server/databases/schemas';
import { call, createUser, fails, ok } from '../../../../tests/helpers';
import { companyService } from '../server/service';
import firstCompany from '../upgrades/2';

test('create, search, update and delete', async () => {
	const created = await ok('POST', '/companies', { code: ' alpha ', name: ' Alpha ', address: '' });
	assert.deepEqual([created.code, created.name, created.address, created.is_active], ['ALPHA', 'Alpha', null, true]);
	await fails('POST', '/companies', { code: 'X', name: '' }, 400, /required/i);
	await fails('POST', '/companies', { code: 'ALPHA', name: 'Again' }, 400, /already/i);

	assert.equal((await ok('GET', '/companies?search=alph')).length, 1);
	assert.equal((await ok('PUT', `/companies/${created.id}`, { is_active: false })).is_active, false);

	await ok('DELETE', `/companies/${created.id}`);
	assert.equal((await call('GET', `/companies/${created.id}`)).status, 404);
});

test('a branch takes currency, tax number and tax status from its parent until it has its own', async () => {
	const head = await ok('POST', '/companies', { code: 'HEAD', name: 'Head', currency: 'usd', tax_id: '01.111', is_taxable: true });
	assert.equal(head.currency, 'USD');

	const branch = await ok('POST', '/companies', { code: 'HEAD-1', name: 'Branch', parent_id: head.id });
	assert.equal(branch.parent_name, 'Head');
	assert.equal(branch.currency, null);
	assert.deepEqual(branch.effective, { currency: 'USD', timezone: 'Asia/Jakarta', tax_id: '01.111', is_taxable: true });

	const own = await ok('PUT', `/companies/${branch.id}`, { currency: 'IDR', is_taxable: false });
	assert.deepEqual([own.effective.currency, own.effective.is_taxable, own.effective.tax_id], ['IDR', false, '01.111']);

	// Empty again: back to the parent's
	assert.equal((await ok('PUT', `/companies/${branch.id}`, { currency: '' })).effective.currency, 'USD');
});

test('a company cannot sit under itself or its own branch, and keeps its branches when deleted', async () => {
	const head = await ok('POST', '/companies', { code: 'TREE', name: 'Tree' });
	const branch = await ok('POST', '/companies', { code: 'TREE-1', name: 'Tree 1', parent_id: head.id });
	const leaf = await ok('POST', '/companies', { code: 'TREE-1A', name: 'Tree 1A', parent_id: branch.id });

	await fails('PUT', `/companies/${head.id}`, { parent_id: head.id }, 400, /under itself/i);
	await fails('PUT', `/companies/${head.id}`, { parent_id: leaf.id }, 400, /under itself/i);
	await fails('POST', '/companies', { code: 'LOST', name: 'Lost', parent_id: '00000000-0000-4000-8000-000000000000' }, 404, /parent/i);
	await fails('DELETE', `/companies/${head.id}`, undefined, 400, /branches/i);

	assert.equal((await ok('PUT', `/companies/${leaf.id}`, { parent_id: head.id })).parent_name, 'Tree');
});

test('users are given access per company, with one default each', async () => {
	const user = await createUser('company-user', ['menu.dashboard.view']);
	const [first, second] = [await ok('POST', '/companies', { code: 'ACC-1', name: 'Access 1' }), await ok('POST', '/companies', { code: 'ACC-2', name: 'Access 2' })];
	const userId = user.id;

	const mineOf = async () =>
		((await call('GET', '/companies/mine', undefined, user)).data as { company: { code: string }; is_default: boolean; active: boolean }[]).filter((entry) => entry.company.code.startsWith('ACC-'));
	assert.deepEqual(await mineOf(), []);

	await ok('PUT', `/companies/${first.id}/users`, { users: [{ user_id: userId, is_default: true }] });
	await ok('PUT', `/companies/${second.id}/users`, { users: [{ user_id: userId, is_default: true }] });

	assert.deepEqual((await mineOf()).map((entry) => [entry.company.code, entry.is_default]), [['ACC-2', true], ['ACC-1', false]]);

	// Removing a company's users takes the access away; an unknown user is refused
	await ok('PUT', `/companies/${second.id}/users`, { users: [] });
	assert.equal((await mineOf()).length, 1);
	await fails('PUT', `/companies/${first.id}/users`, { users: [{ user_id: '00000000-0000-4000-8000-000000000000' }] }, 400, /do not exist/i);
});

test('permissions', async () => {
	const viewer = await createUser('company-viewer', ['menu.company.view']);
	assert.equal((await call('GET', '/companies', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/companies', { code: 'X', name: 'X' }, viewer)).status, 403);
	assert.equal((await call('PUT', '/companies/00000000-0000-4000-8000-000000000000/users', { users: [] }, viewer)).status, 403);
});

test('what a request works in is limited to the companies the user may use', async () => {
	const user = await createUser('company-switcher', ['menu.dashboard.view']);
	const [one, two, other] = [
		await ok('POST', '/companies', { code: 'SW-1', name: 'Switch 1' }),
		await ok('POST', '/companies', { code: 'SW-2', name: 'Switch 2' }),
		await ok('POST', '/companies', { code: 'SW-3', name: 'Switch 3' }),
	];
	await ok('PUT', `/companies/${one.id}/users`, { users: [{ user_id: user.id, is_default: true }] });
	await ok('PUT', `/companies/${two.id}/users`, { users: [{ user_id: user.id }] });

	const codes = async (requested: string | null) => (await companyService.getActiveFor(user.id, { requested })).map((company) => company.code);
	assert.deepEqual(await codes(null), ['SW-1']); // the default
	assert.deepEqual(await codes(`${two.id},${one.id}`), ['SW-2', 'SW-1']); // the first asked is the main one
	assert.deepEqual(await codes(`${other.id},nonsense`), ['SW-1']); // not theirs, so the default
	assert.deepEqual(await codes(`${other.id},${two.id}`), ['SW-2']);

	// Choosing: allowed ones are accepted, the rest refused
	const mine = async (body: unknown) => call('PUT', '/companies/active', body, user);
	assert.equal((await mine({ company_ids: [two.id, one.id] })).status, 200);
	assert.equal((await mine({ company_ids: [other.id] })).status, 400);
	assert.equal((await mine({ company_ids: [] })).status, 400);

	// An admin may work in any active company
	const adminCodes = (await ok('GET', '/companies/mine')).map((entry: { company: { code: string } }) => entry.company.code);
	assert.ok(['SW-1', 'SW-2', 'SW-3'].every((code) => adminCodes.includes(code)));
});

test('the first company is made from the settings, for everyone, once', async () => {
	await call('GET', '/companies'); // make sure the database is ready
	const Rollback = new Error('rollback');

	await assert.rejects(
		db.transaction(async (tx) => {
			await tx.execute(sql`DELETE FROM companies`);
			await tx.execute(sql`DELETE FROM app_settings WHERE key IN ('app_name', 'address', 'currency')`);
			await tx.execute(sql`INSERT INTO app_settings (key, "group", value) VALUES ('app_name', 'general', '"Warung Maju"'), ('address', 'contact', '"Jl. Merdeka 1"'), ('currency', 'regional', '"idr"')`);

			await firstCompany(tx);
			await firstCompany(tx); // a second run adds nothing

			const companies = await tx.execute<{ code: string; name: string; address: string; currency: string }>(sql`SELECT code, name, address, currency FROM companies`);
			assert.deepEqual(companies.map((row) => ({ ...row })), [{ code: 'HQ', name: 'Warung Maju', address: 'Jl. Merdeka 1', currency: 'IDR' }]);

			const [{ users, linked }] = await tx.execute<{ users: number; linked: number }>(sql`
				SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM user_companies WHERE is_default) AS linked
			`);
			assert.equal(linked, users);

			throw Rollback;
		}),
		Rollback,
	);
});

test('a role given for one company counts only while working in that company', async () => {
	// A role that may view contacts, and a user whose own role cannot
	await createUser('contact-viewers', ['menu.contact.view']);
	const [viewers] = await db.select().from(RolesTable).where(eq(RolesTable.name, 'contact-viewers'));
	const user = await createUser('per-company', ['menu.dashboard.view']);
	const [north, south] = [await ok('POST', '/companies', { code: 'RL-N', name: 'North' }), await ok('POST', '/companies', { code: 'RL-S', name: 'South' })];

	await ok('PUT', `/companies/${north.id}/users`, { users: [{ user_id: user.id, role_ids: [viewers.id] }] });
	await ok('PUT', `/companies/${south.id}/users`, { users: [{ user_id: user.id }] });

	const listContacts = async (company: string) => (await call('GET', '/contacts', undefined, user, { 'x-company': company })).status;
	assert.equal(await listContacts(north.id), 200);
	assert.equal(await listContacts(south.id), 403);

	// What the screens show follows the company too
	const permissions = async (company: string) => ((await call('GET', '/auths/profile', undefined, user, { 'x-company': company })).data.permissions as string[]).filter((key) => key.startsWith('menu.contact'));
	assert.deepEqual(await permissions(north.id), ['menu.contact.view']);
	assert.deepEqual(await permissions(south.id), []);

	// The members list says who has which role; unknown roles are refused
	assert.deepEqual((await ok('GET', `/companies/${north.id}/users`)).map((member: { role_ids: string[] }) => member.role_ids), [[viewers.id]]);
	await fails('PUT', `/companies/${south.id}/users`, { users: [{ user_id: user.id, role_ids: ['00000000-0000-4000-8000-000000000000'] }] }, 400, /roles do not exist/i);

	// Taking the roles away, or deleting the company, takes the access with it
	await ok('PUT', `/companies/${north.id}/users`, { users: [{ user_id: user.id }] });
	assert.equal(await listContacts(north.id), 403);
	await ok('PUT', `/companies/${north.id}/users`, { users: [{ user_id: user.id, role_ids: [viewers.id] }] });
	await ok('DELETE', `/companies/${north.id}`);
	assert.equal((await db.execute(sql`SELECT 1 FROM user_role_links WHERE company_id = ${north.id}`)).length, 0);
});
