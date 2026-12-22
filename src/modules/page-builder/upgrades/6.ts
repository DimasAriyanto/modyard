import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';
import { informationSchema } from '../site-contracts';
import { mediaUsageRepository } from '../server/media-usage';
import { CollectionsTable, SiteSettingsTable } from '../server/schema';

/**
 * Version 6: galleries, download collections and the favicon of the website information also record the library files
 * they use, so a file they hold is no longer shown as unused. Those saved before are read once here.
 * Safe to run again: each record's rows are replaced, not added to, and an empty database has nothing to do.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const collections = await tx.select({ id: CollectionsTable.id, items: CollectionsTable.items }).from(CollectionsTable);
	for (const collection of collections) await mediaUsageRepository.replaceForCollection(collection, tx);

	const [stored] = await tx.select({ value: SiteSettingsTable.value }).from(SiteSettingsTable).where(sql`${SiteSettingsTable.key} = 'information'`);
	const information = informationSchema.safeParse(stored?.value);
	await mediaUsageRepository.replaceForInformation(information.success ? information.data.faviconUrl : '', tx);
};

export default upgrade;
