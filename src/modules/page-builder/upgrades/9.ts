import { eq } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';
import { searchTextOf } from '../search-text';
import { PageVersionsTable } from '../server/schema';

/**
 * Version 9: the website search reads the words of each published version (`search_text`), which are written when a page is
 * published. Versions published before that have none, so they are filled here from their saved document.
 * Safe to run again: the text is made from the version alone, so a second run finds nothing to change.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const versions = await tx
		.select({ id: PageVersionsTable.id, title: PageVersionsTable.title, seo_description: PageVersionsTable.seo_description, document: PageVersionsTable.document, search_text: PageVersionsTable.search_text })
		.from(PageVersionsTable);

	for (const version of versions) {
		const search_text = searchTextOf(version);
		if (search_text !== version.search_text) await tx.update(PageVersionsTable).set({ search_text }).where(eq(PageVersionsTable.id, version.id));
	}
};

export default upgrade;
