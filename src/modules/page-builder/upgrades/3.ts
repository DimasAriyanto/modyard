import type { TModuleUpgrade } from '@/types/module';
import { mediaUsageRepository } from '../server/media-usage';
import { PagesTable } from '../server/schema';

/**
 * Version 3: which files a page uses is kept in `page_media_usage`, written when a page is saved.
 * Pages saved before that have no rows yet, so they are read once here.
 * Safe to run again: a page's rows are replaced, not added to, and an empty database has nothing to do.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const pages = await tx.select({ id: PagesTable.id, document: PagesTable.document, cover_url: PagesTable.cover_url }).from(PagesTable);
	for (const page of pages) await mediaUsageRepository.replaceForPage(page, tx);
};

export default upgrade;
