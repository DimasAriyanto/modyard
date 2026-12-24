import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { eq } from 'drizzle-orm';
import { MediaField } from '@/components/media-field';
import { mediaAddress } from '@/contracts/media';
import { backfillMediaHashes } from '@/server/media-hash';
import { getStorage } from '@/server/utils/storage';
import { AuthContext } from '@/contexts/auth-context';
import { db } from '@/server/databases/client';
import { MediaAssetsTable, MediaFoldersTable } from '@/server/databases/schemas';
import { uploadKindOf } from '@/features/upload/apis/upload.api';
import { callForm, createUser, ok } from './helpers';

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A file that passes the signature check, different each time unless `seed` is given */
const picture = (name: string, seed: Buffer = randomBytes(16)) => new File([new Uint8Array([...PNG_HEADER, ...seed])], name, { type: 'image/png' });

const send = (file: File, folder: string, extra: Record<string, string> = {}, user?: Parameters<typeof callForm>[2]) => {
	const form = new FormData();
	form.append('file', file);
	form.append('folder', folder);
	for (const [key, value] of Object.entries(extra)) form.append(key, value);

	return callForm('/uploads/image', form, user);
};

/** Takes the file out of storage again, so a test leaves nothing in public/uploads */
const clean = (ids: string[]) => Promise.all(ids.map((id) => ok('DELETE', `/media/${id}?force=true`)));

test('an upload from anywhere is recorded in the library, in a folder named after where it came from', async () => {
	const result = await send(picture('logo.png'), 'settings');
	assert.equal(result.status, 200, result.text);

	const { asset, url } = result.data;
	assert.equal(result.data.reused, false);
	assert.equal(result.data.address, mediaAddress(asset));
	assert.match(result.data.address, new RegExp(`^/media/${asset.id}/logo\\.png$`));
	assert.deepEqual([asset.name, asset.url, asset.mime_type, asset.driver], ['logo.png', url, 'image/png', 'local']);
	assert.match(asset.hash, /^[0-9a-f]{64}$/);
	const [folder] = await db.select().from(MediaFoldersTable).where(eq(MediaFoldersTable.id, asset.folder_id));
	assert.deepEqual([folder.name, folder.parent_id], ['Settings', null]);

	// The next upload from the same place goes to the same folder, not a second one
	const next = await send(picture('other.png'), 'settings');
	assert.equal(next.data.asset.folder_id, asset.folder_id);
	await clean([asset.id, next.data.asset.id]);
});

test('the same content is stored once, whoever sends it and wherever from', async () => {
	const seed = randomBytes(16);
	const first = await send(picture('first.png', seed), 'products');
	const again = await send(picture('renamed.png', seed), 'avatars');

	assert.equal(again.data.reused, true);
	assert.match(again.message, /already in the library/);
	assert.equal(again.data.asset.id, first.data.asset.id);
	assert.equal(again.data.url, first.data.url);
	assert.equal(again.data.address, first.data.address);
	const same = await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.hash, first.data.asset.hash));
	assert.equal(same.length, 1);
	await clean([first.data.asset.id]);
});

test('a file from the Media screen goes to the folder it is looking at, and a bad folder is refused', async () => {
	const folder = await ok('POST', '/media/folders', { name: 'Brochures' });
	const result = await send(picture('brochure.png'), 'media', { library_folder_id: folder.id });
	assert.equal(result.data.asset.folder_id, folder.id);

	const root = await send(picture('root.png'), 'media');
	assert.equal(root.data.asset.folder_id, null);

	const refused = await send(picture('bad.png'), 'media', { library_folder_id: 'not-an-id' });
	assert.equal(refused.status, 400);
	await clean([result.data.asset.id, root.data.asset.id]);
});

test('a user without media permission can still upload, and what they send is not shown to them', async () => {
	const member = await createUser('uploader', ['menu.dashboard.view']);
	const result = await send(picture('avatar.png'), 'avatars', {}, member);
	assert.equal(result.status, 200, result.text);
	assert.equal(result.data.asset.created_by, member.id);
	assert.equal((await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.id, result.data.asset.id))).length, 1);
	await clean([result.data.asset.id]);
});

test('what is not a picture, or only claims to be, is refused and leaves no record', async () => {
	const before = (await db.select().from(MediaAssetsTable)).length;
	const fake = await send(new File([new Uint8Array([1, 2, 3, 4])], 'fake.png', { type: 'image/png' }), 'uploads');
	assert.equal(fake.status, 400);
	const script = await send(new File(['<script>x</script>'], 'x.html', { type: 'text/html' }), 'uploads');
	assert.equal(script.status, 400);

	assert.equal((await db.select().from(MediaAssetsTable)).length, before);
});

test('the client sends a file to the upload that takes its kind', () => {
	assert.equal(uploadKindOf(new File([''], 'a.png', { type: 'image/png' })), 'image');
	assert.equal(uploadKindOf(new File([''], 'a.mp4', { type: 'video/mp4' })), 'video');
	assert.equal(uploadKindOf(new File([''], 'a.pdf', { type: 'application/pdf' })), 'document');
	assert.equal(uploadKindOf(new File([''], 'a.csv', { type: 'text/csv' })), 'document');
});

const drawField = (props: Partial<Parameters<typeof MediaField>[0]>, auth: { role?: string; permissions?: string[] }) =>
	renderToStaticMarkup(
		createElement(
			QueryClientProvider,
			{ client: new QueryClient() },
			createElement(AuthContext.Provider, { value: auth }, createElement(MediaField, { label: 'Logo', value: '', onChange: () => {}, ...props })),
		) as ReactElement,
	);

test('the picture field opens the library, and offers a plain upload only to those who may not manage it', () => {
	const admin = drawField({ value: '/uploads/a.png' }, { role: 'admin' });
	assert.ok(admin.includes('Change image') && admin.includes('Remove') && admin.includes('src="/uploads/a.png"'));
	assert.ok(!admin.includes('Upload'));

	const member = drawField({}, { role: 'staff', permissions: ['menu.media.view'] });
	assert.ok(member.includes('Choose image') && member.includes('Upload') && !member.includes('Remove'));

	const noLibrary = drawField({}, { role: 'staff', permissions: [] });
	assert.ok(noLibrary.includes('Upload') && !noLibrary.includes('Choose image'));

	const readOnly = drawField({ disabled: true }, { role: 'admin' });
	assert.ok(!readOnly.includes('Upload') && !readOnly.includes('Choose image'));
});

test('the picture field never lets an address be typed', () => {
	const html = drawField({ value: 'https://cdn.test/x.png' }, { role: 'admin' });
	assert.ok(!html.includes('type="text"') && html.includes('cdn.test: x.png'));
});

test('the storage is only asked to delete a path this app wrote', async () => {
	const storage = getStorage('local');
	const asked: string[] = [];
	const original = storage.delete.bind(storage);
	storage.delete = async (path: string) => void asked.push(path);

	try {
		const insert = async (name: string, path: string) => (await db.insert(MediaAssetsTable).values({ name, url: `/uploads/${name}`, path, driver: 'local', mime_type: 'image/png', size: 1 }).returning())[0];
		const odd = await insert('odd.png', '../../package.json');
		const nested = await insert('nested.png', 'products/../../.env');
		const good = await insert('good.png', 'products/1700-abc.png');

		for (const asset of [odd, nested, good]) await ok('DELETE', `/media/${asset.id}`);
		// The records are gone either way, but only the path of the app's own folders reached the storage
		assert.deepEqual(asked, ['products/1700-abc.png']);
		assert.equal((await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.id, odd.id))).length, 0);
	} finally {
		storage.delete = original;
	}
});

test('files from before hashes existed are hashed by reading them again', async () => {
	const seed = randomBytes(16);
	const sent = await send(picture('before-hash.png', seed), 'uploads');
	const { asset } = sent.data;
	const missing = (await db.insert(MediaAssetsTable).values({ name: 'gone.png', url: '/uploads/uploads/not-there.png', path: 'uploads/not-there.png', driver: 'local', mime_type: 'image/png', size: 1 }).returning())[0];
	await db.update(MediaAssetsTable).set({ hash: null }).where(eq(MediaAssetsTable.id, asset.id));
	const hashOf = async (id: string) => (await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.id, id)))[0].hash;

	const dry = await backfillMediaHashes({ dryRun: true });
	assert.ok(dry.updated >= 1 && dry.failed.some((item) => item.name === 'gone.png'));
	assert.equal(await hashOf(asset.id), null);

	await backfillMediaHashes();
	assert.equal(await hashOf(asset.id), asset.hash);
	assert.equal(await hashOf(missing.id), null);

	// The same content is recognised again from then on
	const again = await send(picture('again.png', seed), 'uploads');
	assert.equal(again.data.reused, true);
	assert.equal(again.data.asset.id, asset.id);
	await clean([asset.id]);
	await db.delete(MediaAssetsTable).where(eq(MediaAssetsTable.id, missing.id));
});

test('the picture field still draws with stock photos asked for', () => {
	const html = drawField({ stock: true }, { role: 'admin' });
	assert.ok(html.includes('Choose image'));
	assert.ok(!drawField({}, { role: 'admin' }).includes('Stock'));
});
