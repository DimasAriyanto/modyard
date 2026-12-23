import { asc, eq, sql } from 'drizzle-orm';
import { MediaAssetsTable } from '@/server/databases/schemas';
import { mediaAddress } from '@/contracts/media';
import type { TModuleUpgrade } from '@/types/module';
import { rewriteAddresses } from '../address-rewrite';
import { informationSchema } from '../site-contracts';
import { mediaUsageRepository } from '../server/media-usage';
import { CollectionsTable, PagesTable, PageVersionsTable, SiteSettingsTable } from '../server/schema';

/**
 * Version 7: what pages, posts, collections and the favicon hold for a file of the media library is its address that
 * carries the id (`/media/<id>/<name>`), in place of the address of the storage. A file that moves to another storage then
 * changes in one place. Every saved page and every earlier version of it is rewritten, and the usage is written again from
 * the new addresses. An address that is not a file of the library is left alone.
 * Safe to run again: an address already in the new form is not in the library by its storage address, so nothing changes.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const assets = await tx.select({ id: MediaAssetsTable.id, name: MediaAssetsTable.name, path: MediaAssetsTable.path, url: MediaAssetsTable.url }).from(MediaAssetsTable).orderBy(asc(MediaAssetsTable.created_at));
	// Two files at one storage address would be a mistake; the older one keeps it
	const addressByUrl = new Map<string, string>();
	for (const asset of assets) if (!addressByUrl.has(asset.url)) addressByUrl.set(asset.url, mediaAddress(asset));
	const addressOf = (url: string) => addressByUrl.get(url);
	const changed = <T>(before: T, after: T) => JSON.stringify(before) !== JSON.stringify(after);

	const pages = await tx.select({ id: PagesTable.id, document: PagesTable.document, cover_url: PagesTable.cover_url }).from(PagesTable);
	for (const page of pages) {
		const document = rewriteAddresses(page.document, addressOf);
		const cover_url = rewriteAddresses(page.cover_url, addressOf);
		if (changed(page.document, document) || cover_url !== page.cover_url) await tx.update(PagesTable).set({ document, cover_url }).where(eq(PagesTable.id, page.id));
		await mediaUsageRepository.replaceForPage({ id: page.id, document, cover_url }, tx);
	}

	const versions = await tx.select({ id: PageVersionsTable.id, document: PageVersionsTable.document }).from(PageVersionsTable);
	for (const version of versions) {
		const document = rewriteAddresses(version.document, addressOf);
		if (changed(version.document, document)) await tx.update(PageVersionsTable).set({ document }).where(eq(PageVersionsTable.id, version.id));
	}

	const collections = await tx.select({ id: CollectionsTable.id, items: CollectionsTable.items }).from(CollectionsTable);
	for (const collection of collections) {
		const items = rewriteAddresses(collection.items, addressOf);
		if (changed(collection.items, items)) await tx.update(CollectionsTable).set({ items }).where(eq(CollectionsTable.id, collection.id));
		await mediaUsageRepository.replaceForCollection({ id: collection.id, items }, tx);
	}

	const [stored] = await tx.select({ value: SiteSettingsTable.value }).from(SiteSettingsTable).where(sql`${SiteSettingsTable.key} = 'information'`);
	const information = informationSchema.safeParse(stored?.value);
	if (information.success) {
		const faviconUrl = rewriteAddresses(information.data.faviconUrl, addressOf);
		if (faviconUrl !== information.data.faviconUrl) await tx.update(SiteSettingsTable).set({ value: { ...(stored.value as object), faviconUrl } }).where(sql`${SiteSettingsTable.key} = 'information'`);
		await mediaUsageRepository.replaceForInformation(faviconUrl, tx);
	}
};

export default upgrade;
