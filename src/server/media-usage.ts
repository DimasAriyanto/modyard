import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { MediaAssetsTable, MediaUsageTable } from '@/server/databases/schemas';
import type { TMediaUsage } from '@/contracts/media';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The record that uses files: its kind and its id */
export type TMediaSource = { type: string; id: string };

/** A record of a source type with the places in it where a file is used */
export type TSourceUse = { id: string; fields: string[] };

/** Words a source type's own records: name, link and the places in each */
type TDescribe = (uses: TSourceUse[]) => Promise<TMediaUsage[]>;

const describers = new Map<string, TDescribe>();
const finders = new Map<string, (assetId: string) => Promise<TMediaUsage[]>>();

/**
 * Lets a module word the records it keeps in `media_usage`, so the library can list them and refuse to delete a file that
 * is in use without knowing which modules exist. Registering a type again replaces its describer.
 */
export function registerMediaSource(type: string, describe: TDescribe) {
	describers.set(type, describe);
}

/** The older way, kept until page-builder writes `media_usage`: a module that finds its own users of a file */
export function registerMediaUsage(owner: string, find: (assetId: string) => Promise<TMediaUsage[]>) {
	finders.set(owner, find);
}

/**
 * Writes down which files of the library a record uses now, in place of what was written before. Call it in the
 * transaction that saves the record. An address that is not a file of the library is ignored.
 */
export async function replaceMediaUsage(source: TMediaSource, found: { url: string; field: string }[], executor: TExecutor = db) {
	const urls = [...new Set(found.map((item) => item.url))];
	const assets = urls.length ? await executor.select({ id: MediaAssetsTable.id, url: MediaAssetsTable.url }).from(MediaAssetsTable).where(inArray(MediaAssetsTable.url, urls)) : [];
	const idOf = new Map(assets.map((asset) => [asset.url, asset.id]));
	// A file used twice in one place is written once
	const rows = new Map<string, typeof MediaUsageTable.$inferInsert>();
	for (const { url, field } of found) {
		const assetId = idOf.get(url);
		if (assetId) rows.set(`${assetId}|${field}`, { source_type: source.type, source_id: source.id, asset_id: assetId, field });
	}

	await clearMediaUsage(source, executor);
	if (rows.size) await executor.insert(MediaUsageTable).values([...rows.values()]);
}

/** Forgets what a record used, for when the record is deleted */
export async function clearMediaUsage(source: TMediaSource, executor: TExecutor = db) {
	await executor.delete(MediaUsageTable).where(and(eq(MediaUsageTable.source_type, source.type), eq(MediaUsageTable.source_id, source.id)));
}

/** Every record that uses the file, from all modules that registered */
export async function mediaUsageOf(assetId: string): Promise<TMediaUsage[]> {
	const rows = await db.select().from(MediaUsageTable).where(eq(MediaUsageTable.asset_id, assetId)).orderBy(MediaUsageTable.source_type, MediaUsageTable.source_id, MediaUsageTable.field);
	const bySource = new Map<string, Map<string, string[]>>();
	for (const row of rows) {
		const records = bySource.get(row.source_type) ?? new Map<string, string[]>();
		records.set(row.source_id, [...(records.get(row.source_id) ?? []), row.field]);
		bySource.set(row.source_type, records);
	}

	const described = await Promise.all(
		[...bySource].map(([type, records]) => {
			const uses = [...records].map(([id, fields]) => ({ id, fields }));

			// A type nobody words is still reported, so the file is never shown as free
			return describers.get(type)?.(uses) ?? uses.map((use): TMediaUsage => ({ id: use.id, kind: type, title: use.id, href: '', places: use.fields }));
		}),
	);
	const found = await Promise.all([...finders.values()].map((find) => find(assetId)));

	return [...described.flat(), ...found.flat()];
}
