import { isNull } from 'drizzle-orm';
import { MediaAssetsTable } from '@/server/databases/schemas';
import { activeStorageDriver } from '@/server/utils/storage';
import type { TModuleUpgrade } from '@/types/module';

/**
 * Version 4: every file of the media library records the storage driver that keeps it.
 * Files from before that are given the driver that is active now, the one they were uploaded to.
 * Run it before changing `STORAGE_DRIVER`, or the old files are given the new driver by mistake.
 * Safe to run again: only files with no driver are touched.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	await tx.update(MediaAssetsTable).set({ driver: activeStorageDriver() }).where(isNull(MediaAssetsTable.driver));
};

export default upgrade;
