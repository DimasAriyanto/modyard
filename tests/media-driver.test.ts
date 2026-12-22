import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { MediaAssetsTable } from '@/server/databases/schemas';
import { activeStorageDriver, getStorage, isStorageConfigured } from '@/server/utils/storage';
import upgradeToFour from '@/modules/page-builder/upgrades/4';
import { fails, ok } from './helpers';

const upload = (name: string) => ok('POST', '/media', { name, url: `/uploads/media/${name}`, path: `media/${name}`, mime_type: 'image/jpeg', size: 10 });
const driverOf = async (id: string) => (await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.id, id)))[0]?.driver;

test('a file records the driver that keeps it', async () => {
	const file = await upload('driver-recorded.jpg');

	assert.equal(file.driver, activeStorageDriver());
	assert.equal(await driverOf(file.id), activeStorageDriver());
});

test('each driver has its own storage, and the default is the one for new uploads', () => {
	assert.equal(getStorage(), getStorage(activeStorageDriver()));
	assert.notEqual(getStorage('local'), getStorage('s3'));
	assert.equal(isStorageConfigured('local'), true);
});

test('a file kept in a driver that is not set up here is not deleted, and the record stays', async () => {
	const file = await upload('driver-elsewhere.jpg');
	await db.update(MediaAssetsTable).set({ driver: 'cloudinary' }).where(eq(MediaAssetsTable.id, file.id));
	const configured = isStorageConfigured('cloudinary');

	if (!configured) {
		await fails('DELETE', `/media/${file.id}`, undefined, 400, /kept in cloudinary storage, which is not set up here/);
		assert.equal(await driverOf(file.id), 'cloudinary');
	}
});

test('the data upgrade gives files from before the column the active driver, and keeps the others', async () => {
	const [old] = await db.insert(MediaAssetsTable).values({ name: 'before.jpg', url: '/uploads/media/before.jpg', path: 'media/before.jpg', mime_type: 'image/jpeg', size: 1 }).returning();
	const [moved] = await db.insert(MediaAssetsTable).values({ name: 'moved.jpg', url: 'https://cdn.test/moved.jpg', path: 'media/moved.jpg', driver: 's3', mime_type: 'image/jpeg', size: 1 }).returning();
	assert.equal(await driverOf(old.id), null);

	await db.transaction((tx) => upgradeToFour(tx));
	assert.equal(await driverOf(old.id), activeStorageDriver());
	assert.equal(await driverOf(moved.id), 's3');

	await db.transaction((tx) => upgradeToFour(tx));
	assert.equal(await driverOf(old.id), activeStorageDriver());
});
