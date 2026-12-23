import assert from 'node:assert/strict';
import { test } from 'node:test';
import { db } from '@/server/databases/client';
import { RolesTable } from '@/server/databases/schemas';
import { mediaAddress } from '@/contracts/media';
import { adoptStoredFile, indexCoreMedia } from '@/server/media-index';
import { mediaUsageOf } from '@/server/media-usage';
import { ok } from './helpers';

const upload = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });

async function newUser(email: string, avatar_url?: string) {
	const [role] = await db.select().from(RolesTable).limit(1);

	return ok('POST', '/users', { email, password: 'secret123', name: email, avatar_url, role_id: role.id });
}

test('the photo of a user is a use of the file, until the photo changes or the user is deleted', async () => {
	const first = await upload('core-first.jpg');
	const second = await upload('core-second.jpg');
	const user = await newUser('core-photo@example.test', first.url);

	const [use] = await mediaUsageOf(first.id);
	assert.deepEqual([use.id, use.kind, use.places], [user.id, 'User', ['Profile photo']]);

	await ok('PUT', `/users/${user.id}`, { avatar_url: second.url });
	assert.deepEqual(await mediaUsageOf(first.id), []);
	assert.equal((await mediaUsageOf(second.id)).length, 1);

	// A change that leaves the photo out keeps it
	await ok('PUT', `/users/${user.id}`, { name: 'Renamed' });
	assert.equal((await mediaUsageOf(second.id)).length, 1);

	await ok('DELETE', `/users/${user.id}`);
	assert.deepEqual(await mediaUsageOf(second.id), []);
});

test('the logo and the sharing image of the settings are uses of their files', async () => {
	const logo = await upload('core-logo.jpg');
	const sharing = await upload('core-sharing.jpg');

	await ok('PUT', '/settings', { logo_url: mediaAddress(logo), og_image_url: sharing.url });
	const [logoUse] = await mediaUsageOf(logo.id);
	assert.deepEqual([logoUse.kind, logoUse.places], ['Setting', ['Logo']]);
	assert.deepEqual((await mediaUsageOf(sharing.id))[0].places, ['Sharing image']);

	await ok('PUT', '/settings', { og_image_url: '' });
	assert.deepEqual(await mediaUsageOf(sharing.id), []);
	assert.equal((await mediaUsageOf(logo.id)).length, 1);
});

test('a file stored before the library existed is brought in once, and anything else is left alone', async () => {
	const address = await adoptStoredFile('/uploads/products/old-picture.png');
	assert.match(address ?? '', /^\/media\/[0-9a-f-]{36}\/old-picture\.png$/);
	assert.equal(await adoptStoredFile('/uploads/products/old-picture.png'), address);
	assert.equal(await adoptStoredFile('https://lh3.googleusercontent.com/a/photo=s96'), null);
	assert.equal(await adoptStoredFile(null), null);
});

test('indexing the core pictures records the photos that were saved before, and can run again', async () => {
	const [role] = await db.select().from(RolesTable).limit(1);
	const user = await ok('POST', '/users', { email: 'core-old@example.test', password: 'secret123', role_id: role.id });
	// A photo written straight to the table, as it was before the library kept track
	const { UsersTable } = await import('@/server/databases/schemas');
	const { eq } = await import('drizzle-orm');
	await db.update(UsersTable).set({ avatar_url: '/uploads/avatars/legacy-photo.jpg' }).where(eq(UsersTable.id, user.id));

	await indexCoreMedia();
	const again = await indexCoreMedia();
	assert.ok(again.users >= 1);

	const address = await adoptStoredFile('/uploads/avatars/legacy-photo.jpg');
	const id = /^\/media\/([0-9a-f-]{36})\//.exec(address ?? '')?.[1];
	assert.ok(id);
	assert.equal((await mediaUsageOf(id)).length, 1);
});
