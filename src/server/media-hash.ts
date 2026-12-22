import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { eq, isNull } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { MediaAssetsTable } from '@/server/databases/schemas';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

/** The bytes of a file of the library: read from this app's public folder, or fetched from where it is kept */
async function contentOf(url: string): Promise<Buffer> {
	if (url.startsWith('/')) {
		const file = path.join(PUBLIC_DIR, path.normalize(url));
		// An address that climbs out of the public folder is not a file of the library
		if (!file.startsWith(PUBLIC_DIR + path.sep)) throw new Error('Address outside the public folder');

		return readFile(file);
	}

	const response = await fetch(url);
	if (!response.ok) throw new Error(`Could not read the file (${response.status})`);

	return Buffer.from(await response.arrayBuffer());
}

/**
 * Gives files from before the hash existed their hash, by reading them again, so the same content is recognised from then
 * on. A file that cannot be read is left as it is and reported. Files with the same content are not merged.
 */
export async function backfillMediaHashes({ dryRun = false }: { dryRun?: boolean } = {}) {
	const assets = await db.select({ id: MediaAssetsTable.id, name: MediaAssetsTable.name, url: MediaAssetsTable.url }).from(MediaAssetsTable).where(isNull(MediaAssetsTable.hash));
	const failed: { name: string; reason: string }[] = [];
	let updated = 0;

	for (const asset of assets) {
		try {
			const hash = createHash('sha256').update(await contentOf(asset.url)).digest('hex');
			if (!dryRun) await db.update(MediaAssetsTable).set({ hash }).where(eq(MediaAssetsTable.id, asset.id));
			updated += 1;
		} catch (error) {
			failed.push({ name: asset.name, reason: error instanceof Error ? error.message : 'Unknown error' });
		}
	}

	return { found: assets.length, updated, failed };
}
