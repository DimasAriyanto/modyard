import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AuditLogsTable, MediaAssetsTable } from '@/server/databases/schemas';
import { replaceMediaUsage } from '@/server/media-usage';
import { call, createUser, ok } from './helpers';

const DAY = 24 * 60 * 60 * 1000;
const upload = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });
const age = (id: string, days: number) => db.update(MediaAssetsTable).set({ created_at: new Date(Date.now() - days * DAY).toISOString() }).where(eq(MediaAssetsTable.id, id));
const unusedNames = async () => (await ok('GET', '/media?unused=true&limit=100')).map((asset: { name: string }) => asset.name);

test('the list of unused files holds old files that nothing uses, from every folder', async () => {
	const old = await upload('clean-old.jpg');
	const fresh = await upload('clean-fresh.jpg');
	const used = await upload('clean-used.jpg');
	await age(old.id, 30);
	await age(used.id, 30);
	await replaceMediaUsage({ type: 'test-record', id: randomUUID() }, [{ url: used.url, field: 'cover' }]);

	const names = await unusedNames();
	assert.ok(names.includes('clean-old.jpg'));
	assert.ok(!names.includes('clean-fresh.jpg'), 'a recent upload may still be waiting for its form');
	assert.ok(!names.includes('clean-used.jpg'));
	assert.ok(fresh.id);
});

test('deleting unused files removes the chosen ones, skips the rest, and leaves a trace', async () => {
	const old = await upload('clean-gone.jpg');
	const fresh = await upload('clean-recent.jpg');
	const used = await upload('clean-kept.jpg');
	await age(old.id, 30);
	await age(used.id, 30);
	await replaceMediaUsage({ type: 'test-record', id: randomUUID() }, [{ url: used.url, field: 'cover' }]);

	const result = await ok('POST', '/media/delete-unused', { ids: [old.id, fresh.id, used.id, old.id] });
	assert.deepEqual(result, { deleted: 1, skipped: 2 });

	const left = await db.select({ id: MediaAssetsTable.id }).from(MediaAssetsTable).where(inArray(MediaAssetsTable.id, [old.id, fresh.id, used.id]));
	assert.deepEqual(left.map((row) => row.id).sort(), [fresh.id, used.id].sort());

	const [trace] = await db.select().from(AuditLogsTable).where(eq(AuditLogsTable.entity_id, old.id));
	assert.deepEqual([trace.entity, trace.action], ['media', 'delete']);
});

test('only someone who may manage the library can delete unused files', async () => {
	const viewer = await createUser('media-viewer-clean', ['menu.media.view']);
	const old = await upload('clean-protected.jpg');
	await age(old.id, 30);

	assert.equal((await call('POST', '/media/delete-unused', { ids: [old.id] }, viewer)).status, 403);
	assert.equal((await call('POST', '/media/delete-unused', { ids: [] })).status, 400);
	assert.equal((await ok('GET', `/media/${old.id}/usage`)).length, 0);
});

test('a scan of the storage names the files the library has no record of, and only those', async () => {
	const known = await upload('scan-known.jpg');
	const { findUnlistedFiles } = await import('@/server/media-scan');

	const result = await findUnlistedFiles(async (folder) => (folder === 'media' ? [known.path, 'media/never-recorded.jpg'] : folder === 'products' ? ['products/stray.png'] : []));
	assert.deepEqual(result, { checked: 3, unlisted: ['media/never-recorded.jpg', 'products/stray.png'] });
});
