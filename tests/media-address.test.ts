import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '@/server';
import { mediaAddress, mediaIdOf } from '@/contracts/media';
import { ok } from './helpers';

const upload = (name: string, url = `/uploads/media/${name}`) => ok('POST', '/media', { name, url, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });
/** What a visitor does: no sign-in */
const visit = (path: string) => app.request(`http://localhost/api/v1${path}`, { redirect: 'manual' });

test('the address of a file carries its id and a readable name', () => {
	const id = '3f0a8c1e-5b2d-4c6a-9e71-0d4b2a6c8f10';

	assert.equal(mediaAddress({ id, name: 'Foto Wisuda 2026.JPG', path: 'media/1700-abc.jpg' }), `/media/${id}/foto-wisuda-2026.jpg`);
	assert.equal(mediaAddress({ id, name: '???', path: 'products/1700-abc.png' }), `/media/${id}/file.png`);
	assert.equal(mediaAddress({ id, name: 'Résumé', path: 'media/x' }), `/media/${id}/r-sum`);
	assert.equal(mediaIdOf(`/media/${id}/foto.jpg`), id);
	assert.equal(mediaIdOf(`/media/${id.toUpperCase()}`), id);
	assert.equal(mediaIdOf('/uploads/media/foto.jpg'), undefined);
	assert.equal(mediaIdOf('https://cdn.test/media/foto.jpg'), undefined);
});

test('a visitor reaches a file through its id, wherever it is kept', async () => {
	const local = await upload('route-local.jpg');
	const remote = await upload('route-remote.jpg', 'https://project.supabase.co/storage/v1/object/public/uploads/media/route-remote.jpg');

	const first = await visit(`/media/${local.id}/file`);
	assert.equal(first.status, 302);
	assert.equal(first.headers.get('location'), '/uploads/media/route-local.jpg');
	assert.match(first.headers.get('cache-control') ?? '', /public, max-age=\d+/);
	assert.doesNotMatch(first.headers.get('cache-control') ?? '', /immutable/);

	const second = await visit(`/media/${remote.id}/file`);
	assert.equal(second.headers.get('location'), remote.url);
});

test('a file that is gone, or an id that is not one, is not found', async () => {
	const gone = await upload('route-gone.jpg');
	await ok('DELETE', `/media/${gone.id}`);

	assert.equal((await visit(`/media/${gone.id}/file`)).status, 404);
	assert.equal((await visit('/media/3f0a8c1e-5b2d-4c6a-9e71-0d4b2a6c8f10/file')).status, 404);
	assert.equal((await visit('/media/not-an-id/file')).status, 400);
});

test('the library screens still need a sign-in', async () => {
	assert.equal((await visit('/media')).status, 401);
	assert.equal((await visit('/media/3f0a8c1e-5b2d-4c6a-9e71-0d4b2a6c8f10/usage')).status, 401);
});
