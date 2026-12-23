import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { mediaUsageOf } from '@/server/media-usage';
import { CompaniesTable } from '../server/schema';
import upgrade from '../upgrades/2';
import { ok } from '../../../../tests/helpers';

const upload = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/png', size: 10 });

test('the logo of a company shows as a use of its file, follows a change and goes with the company', async () => {
	const first = await upload('company-first.png');
	const second = await upload('company-second.png');
	const company = await ok('POST', '/companies', { code: 'LOGO', name: 'Logo Co', logo_url: first.url });

	const [use] = await mediaUsageOf(first.id);
	assert.deepEqual([use.id, use.kind, use.title, use.places], [company.id, 'Company', 'Logo Co', ['Logo']]);

	await ok('PUT', `/companies/${company.id}`, { name: 'Logo Company' });
	assert.equal((await mediaUsageOf(first.id)).length, 1);

	await ok('PUT', `/companies/${company.id}`, { logo_url: second.url });
	assert.deepEqual(await mediaUsageOf(first.id), []);
	assert.equal((await mediaUsageOf(second.id)).length, 1);

	await ok('DELETE', `/companies/${company.id}`);
	assert.deepEqual(await mediaUsageOf(second.id), []);
});

test('the upgrade brings earlier logos into the library, once, and leaves other addresses alone', async () => {
	const own = await ok('POST', '/companies', { code: 'OLDLOGO', name: 'Old' });
	const elsewhere = await ok('POST', '/companies', { code: 'FARLOGO', name: 'Far' });
	await db.update(CompaniesTable).set({ logo_url: '/uploads/uploads/earlier-logo.png' }).where(eq(CompaniesTable.id, own.id));
	await db.update(CompaniesTable).set({ logo_url: 'https://example.test/logo.png' }).where(eq(CompaniesTable.id, elsewhere.id));

	await db.transaction((tx) => upgrade(tx));
	await db.transaction((tx) => upgrade(tx));

	const [moved] = await db.select().from(CompaniesTable).where(eq(CompaniesTable.id, own.id));
	const id = /^\/media\/([0-9a-f-]{36})\/earlier-logo\.png$/.exec(moved.logo_url ?? '')?.[1];
	assert.ok(id, `kept ${moved.logo_url}`);
	assert.equal((await mediaUsageOf(id)).length, 1);

	const [other] = await db.select().from(CompaniesTable).where(eq(CompaniesTable.id, elsewhere.id));
	assert.equal(other.logo_url, 'https://example.test/logo.png');
});
