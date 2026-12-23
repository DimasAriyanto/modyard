import { db } from '@/server/databases/client';
import { MediaAssetsTable } from '@/server/databases/schemas';
import { getStorage } from '@/server/utils/storage';
import { ALLOWED_UPLOAD_FOLDERS } from '@/server/utils/storage/upload-policy';

/**
 * The files in the storage that the library has no record of: left by an upload that was never recorded, or by a record that
 * was deleted without its file. Only reports; nothing is changed. A file may still be used by an address written before the
 * library existed, so look at each before removing it.
 */
export async function findUnlistedFiles(list: (folder: string) => Promise<string[]>) {
	const known = new Set((await db.select({ path: MediaAssetsTable.path }).from(MediaAssetsTable)).map((asset) => asset.path));
	const unlisted: string[] = [];
	let checked = 0;

	for (const folder of ALLOWED_UPLOAD_FOLDERS) {
		for (const path of await list(folder)) {
			checked += 1;
			if (!known.has(path)) unlisted.push(path);
		}
	}

	return { checked, unlisted };
}

/** Same, for the storage this app writes to. A storage that cannot list its files answers nothing */
export async function scanActiveStorage() {
	const storage = getStorage();
	if (!storage.list) return null;

	return findUnlistedFiles((folder) => storage.list!(folder));
}
