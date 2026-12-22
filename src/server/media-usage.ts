import type { TMediaUsage } from '@/contracts/media';

type TFindUsage = (assetId: string) => Promise<TMediaUsage[]>;

const finders = new Map<string, TFindUsage>();

/**
 * Lets a module say where it uses the files of the media library, so the library can show it and refuse to delete a file
 * that is in use without knowing which modules exist. Registering again under the same name replaces the finder.
 */
export function registerMediaUsage(owner: string, find: TFindUsage) {
	finders.set(owner, find);
}

/** Every record that uses the file, from all modules that registered */
export async function mediaUsageOf(assetId: string): Promise<TMediaUsage[]> {
	const found = await Promise.all([...finders.values()].map((find) => find(assetId)));

	return found.flat();
}
