import { eq, inArray } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { MediaAssetsTable } from '@/server/databases/schemas';
import { registerMediaUsage } from '@/server/media-usage';
import type { TMediaUsage } from '@/contracts/media';
import type { TPageDocument } from '../contracts';
import { describeUsagePlace, usageEditorPath } from '../usage-places';
import { PageMediaUsageTable, PagesTable } from './schema';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export const COVER_FIELD = 'cover';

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
		const found = addressesIn(page.document, page.cover_url);
		const urls = [...new Set(found.map((item) => item.url))];
		const assets = urls.length ? await executor.select({ id: MediaAssetsTable.id, url: MediaAssetsTable.url }).from(MediaAssetsTable).where(inArray(MediaAssetsTable.url, urls)) : [];
		const idOf = new Map(assets.map((asset) => [asset.url, asset.id]));
		// A file used twice in one place is written once
		const rows = new Map<string, { page_id: string; asset_id: string; field: string }>();
		for (const { url, field } of found) {
			const assetId = idOf.get(url);
			if (assetId) rows.set(`${assetId}|${field}`, { page_id: page.id, asset_id: assetId, field });
		}

		await executor.delete(PageMediaUsageTable).where(eq(PageMediaUsageTable.page_id, page.id));
		if (rows.size) await executor.insert(PageMediaUsageTable).values([...rows.values()]);
	},

	/** The pages that use a file, each once, with the places in it */
	async pagesUsing(assetId: string) {
		const rows = await db
			.select({ id: PagesTable.id, type: PagesTable.type, title: PagesTable.title, locale: PagesTable.locale, field: PageMediaUsageTable.field })
			.from(PageMediaUsageTable)
			.innerJoin(PagesTable, eq(PagesTable.id, PageMediaUsageTable.page_id))
			.where(eq(PageMediaUsageTable.asset_id, assetId))
			.orderBy(PagesTable.title, PageMediaUsageTable.field);
		const pages = new Map<string, { id: string; type: 'page' | 'post'; title: string; locale: string; fields: string[] }>();
		for (const { field, ...page } of rows) pages.set(page.id, { ...(pages.get(page.id) ?? { ...page, fields: [] }), fields: [...(pages.get(page.id)?.fields ?? []), field] });

		return [...pages.values()].map(
			(page): TMediaUsage => ({
				id: page.id,
				kind: page.type === 'post' ? 'Post' : 'Page',
				title: page.title,
				href: usageEditorPath(page),
				places: [...new Set(page.fields.map(describeUsagePlace))],
				note: page.locale.toUpperCase(),
			}),
		);
	},

	async isUsed(assetId: string) {
		const [row] = await db.select({ page_id: PageMediaUsageTable.page_id }).from(PageMediaUsageTable).where(eq(PageMediaUsageTable.asset_id, assetId)).limit(1);

		return Boolean(row);
	},
};

registerMediaUsage('page-builder', (assetId) => mediaUsageRepository.pagesUsing(assetId));
