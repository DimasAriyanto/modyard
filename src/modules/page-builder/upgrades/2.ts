import { eq } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';
import { convertDocumentText } from '../text-convert';
import { PagesTable, PageVersionsTable } from '../server/schema';

/**
 * Version 2: Heading, Paragraph and Rich text became one element, Text.
 * Every saved page and every earlier version of it is rewritten, so nothing is left in the old shapes.
 * Safe to run again: a document with no old text elements is left alone, and an empty database has nothing to do.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const pages = await tx.select({ id: PagesTable.id, document: PagesTable.document }).from(PagesTable);
	for (const page of pages) {
		const document = convertDocumentText(page.document);
		if (JSON.stringify(document) !== JSON.stringify(page.document)) await tx.update(PagesTable).set({ document }).where(eq(PagesTable.id, page.id));
	}

	const versions = await tx.select({ id: PageVersionsTable.id, document: PageVersionsTable.document }).from(PageVersionsTable);
	for (const version of versions) {
		const document = convertDocumentText(version.document);
		if (JSON.stringify(document) !== JSON.stringify(version.document)) await tx.update(PageVersionsTable).set({ document }).where(eq(PageVersionsTable.id, version.id));
	}
};

export default upgrade;
