import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { db } from '@/server/databases/client';
import { MediaUsageTable } from '@/server/databases/schemas';
import { eq } from 'drizzle-orm';
import { clearMediaUsage, mediaUsageOf, registerMediaSource, replaceMediaUsage } from '@/server/media-usage';
import { fails, ok } from './helpers';

const upload = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });

registerMediaSource('test-record', async (uses) =>
	uses.map((use) => ({ id: use.id, kind: 'Test record', title: `Record ${use.id.slice(0, 4)}`, href: `/test/${use.id}`, places: use.fields.map((field) => `In ${field}`) })),
);

test('a record that says which files it uses shows up for each of them, in its own words', async () => {
	const first = await upload('general-one.jpg');
	const second = await upload('general-two.jpg');
	const record = { type: 'test-record', id: randomUUID() };

	await replaceMediaUsage(record, [
		{ url: first.url, field: 'cover' },
		{ url: first.url, field: 'cover' },
		{ url: second.url, field: 'gallery.0' },
		{ url: 'https://elsewhere.test/not-in-library.jpg', field: 'logo' },
	]);

	const [use] = await mediaUsageOf(first.id);
	assert.equal(use.id, record.id);
	assert.deepEqual([use.kind, use.href, use.places], ['Test record', `/test/${record.id}`, ['In cover']]);
	assert.equal((await mediaUsageOf(second.id)).length, 1);
	const rows = await db.select().from(MediaUsageTable).where(eq(MediaUsageTable.source_id, record.id));
	assert.equal(rows.length, 2);
});

test('saving again replaces what was written, and clearing forgets the record', async () => {
	const file = await upload('general-replace.jpg');
	const other = await upload('general-other.jpg');
	const record = { type: 'test-record', id: randomUUID() };

	await replaceMediaUsage(record, [{ url: file.url, field: 'cover' }]);
	await replaceMediaUsage(record, [{ url: other.url, field: 'cover' }]);
	assert.deepEqual(await mediaUsageOf(file.id), []);
	assert.equal((await mediaUsageOf(other.id)).length, 1);

	await clearMediaUsage(record);
	assert.deepEqual(await mediaUsageOf(other.id), []);
});

test('a file that a record uses is not deleted unless forced, whichever module the record belongs to', async () => {
	const file = await upload('general-guarded.jpg');
	const record = { type: 'test-record', id: randomUUID() };
	await replaceMediaUsage(record, [{ url: file.url, field: 'cover' }]);

	await fails('DELETE', `/media/${file.id}`, undefined, 400, /used in 1 place.*Record/);
	await ok('DELETE', `/media/${file.id}?force=true`);
	// The rows go with the file
	assert.deepEqual(await mediaUsageOf(file.id), []);
});

test('a source type that nobody worded still keeps its file from looking free', async () => {
	const file = await upload('general-unworded.jpg');
	await replaceMediaUsage({ type: 'unknown-type', id: randomUUID() }, [{ url: file.url, field: 'image' }]);

	const [use] = await mediaUsageOf(file.id);
	assert.equal(use.kind, 'unknown-type');
	await fails('DELETE', `/media/${file.id}`, undefined, 400, /used in 1 place/);
});
