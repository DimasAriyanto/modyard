import { inArray } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { clearMediaUsage, registerMediaSource, replaceMediaUsage } from '@/server/media-usage';
import type { TMediaUsage } from '@/contracts/media';
import type { TPageDocument } from '../contracts';
import { describeUsagePlace, usageEditorPath } from '../usage-places';
import { PagesTable } from './schema';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export const COVER_FIELD = 'cover';

/** Pages and posts are one source of media usage */
export const PAGE_SOURCE = 'page';

/** An address inside text that is HTML: a picture, a link to a file or a background */
const HTML_ADDRESS = /(?:src|href)="([^"]+)"|url\(["']?([^)"']+)["']?\)/g;

/** Files of the library are kept at an address of this site or on the web, so other texts need not be looked up */
const LOOKS_LIKE_ADDRESS = /^(\/|https?:\/\/)/i;

/** Every string in the document with the path it sits at, in reading order */
function* strings(node: unknown, path: string): Generator<[string, string]> {
	if (typeof node === 'string') yield [path, node];
	else if (Array.isArray(node)) for (const [index, item] of node.entries()) yield* strings(item, path ? `${path}.${index}` : String(index));
	else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) yield* strings(value, path ? `${path}.${key}` : key);
}

/**
 * The addresses a page holds, and where. A setting that is an address is found whatever element or block it belongs to,
 * so a new element needs nothing here. Text keeps pictures inside its HTML, so those are read out of it
 */
export function addressesIn(document: TPageDocument, coverUrl?: string | null) {
	const found: { url: string; field: string }[] = [];
	if (coverUrl) found.push({ url: coverUrl, field: COVER_FIELD });
	for (const [field, value] of strings(document, '')) {
		if (value.includes('<')) for (const match of value.matchAll(HTML_ADDRESS)) found.push({ url: match[1] ?? match[2], field });
		else found.push({ url: value, field });
	}

	return found.filter((item) => LOOKS_LIKE_ADDRESS.test(item.url));
}

export const mediaUsageRepository = {
	/** Writes down which files of the media library this page uses now, in place of what was written before */
	async replaceForPage(page: Pick<typeof PagesTable.$inferSelect, 'id' | 'document' | 'cover_url'>, executor: TExecutor = db) {
		await replaceMediaUsage({ type: PAGE_SOURCE, id: page.id }, addressesIn(page.document, page.cover_url), executor);
	},

	/** For when the page is deleted: nothing else ties its rows to it */
	async clearForPage(pageId: string, executor: TExecutor = db) {
		await clearMediaUsage({ type: PAGE_SOURCE, id: pageId }, executor);
	},
};

registerMediaSource(PAGE_SOURCE, async (uses) => {
	const pages = await db
		.select({ id: PagesTable.id, type: PagesTable.type, title: PagesTable.title, locale: PagesTable.locale })
		.from(PagesTable)
		.where(inArray(PagesTable.id, uses.map((use) => use.id)));
	const placesOf = new Map(uses.map((use) => [use.id, use.fields]));

	return pages
		.map(
			(page): TMediaUsage => ({
				id: page.id,
				kind: page.type === 'post' ? 'Post' : 'Page',
				title: page.title,
				href: usageEditorPath(page),
				places: [...new Set((placesOf.get(page.id) ?? []).map(describeUsagePlace))],
				note: page.locale.toUpperCase(),
			}),
		)
		.sort((a, b) => a.title.localeCompare(b.title));
});
