/**
 * Copy the content of the old content features into page builder: articles and their categories
 * become posts and categories, the old gallery an album, the FAQ and the legal texts pages.
 *
 * The old data is only read. Anything already present at the same address is left alone, so
 * running it again is harmless. Remove this file together with the old features.
 */
import sanitizeHtml from 'sanitize-html';
import { asc, inArray } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { AppSettingsTable, ArticleCategoriesTable, ArticlesTable, FaqsTable, GalleriesTable } from '@/server/databases/schemas';
import { CONTENT_LOCALES, DEFAULT_CONTENT_LOCALE, isContentLocale, type TContentLocale } from '@/i18n/config';
import { slugify, truncate } from '@/libs/string';
import { baseSlugSchema, pageDocumentSchema, sourceUrl, type TCollectionItem, type TPageDocument, type TPageElement } from '../contracts';
import { categoryRepository, collectionRepository } from './content-repository';
import { toTextElement } from '../text-convert';
import { LEGAL_PAGES } from './legal-content';
import { albumService, categoryService } from './content-service';
import { pageRepository } from './repository';
import { pageService, postService } from './service';

const FAQ_TITLE = { id: 'Pertanyaan Umum', en: 'Frequently Asked Questions' };

const MAX_ACCORDION_ITEMS = 50;
const MAX_ALBUM_ITEMS = 200;

export type TImportReport = {
	/** What was copied, or would be in a dry run */
	created: string[];
	skipped: string[];
	/** Things that were copied but not exactly as they were */
	notes: string[];
};

/** A valid address as close to the old one as possible */
function toSlug(old: string) {
	if (baseSlugSchema.safeParse(old).success) return old;

	const slug = slugify(old).replace(/_/g, '-').slice(0, 120).replace(/-+/g, '-').replace(/^-+|-+$/g, '');

	return baseSlugSchema.safeParse(slug).success && slug ? slug : null;
}

const plainText = (html: string) =>
	sanitizeHtml(html.replace(/</g, ' <'), { allowedTags: [], allowedAttributes: {} })
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();

function toDocument(prefix: string, elements: Omit<TPageElement, 'id' | 'settings'>[]): TPageDocument {
	return {
		sections: [
			{
				id: `${prefix}-section`,
				settings: { background: 'none', padding: 'md', width: 'contained' },
				columns: [
					{
						id: `${prefix}-column`,
						width: { desktop: 12, tablet: 12, mobile: 12 },
						elements: elements.map((element, index) => toTextElement({ ...element, id: `${prefix}-element-${index}`, settings: { align: 'left' } } as TPageElement)),
					},
				],
			},
		],
	};
}

export async function importLegacy({ dryRun = false } = {}): Promise<TImportReport> {
	const report: TImportReport = { created: [], skipped: [], notes: [] };

	await importArticles(report, dryRun);
	await importGallery(report, dryRun);
	await importFaqs(report, dryRun);
	await importLegalPages(report, dryRun);

	return report;
}

async function importArticles(report: TImportReport, dryRun: boolean) {
	const locale = DEFAULT_CONTENT_LOCALE;
	const articles = await db.select().from(ArticlesTable).orderBy(asc(ArticlesTable.created_at));
	const oldCategories = await db.select().from(ArticleCategoriesTable).orderBy(asc(ArticleCategoriesTable.name));

	// Old category ID to new one
	const categoryIds = new Map<string, string>();

	const ensureCategory = async (name: string, slug: string) => {
		const existing = await categoryRepository.findBySlug(locale, slug);
		if (existing) return existing.id;

		report.created.push(`category "${name}"`);

		return dryRun ? slug : (await categoryService.create({ name, slug, locale, is_active: true })).id;
	};

	for (const category of oldCategories) {
		const slug = toSlug(category.slug);
		if (!slug) {
			report.skipped.push(`category "${category.name}": no usable address, its articles go to "Umum"`);
			continue;
		}
		categoryIds.set(category.id, await ensureCategory(category.name, slug));
	}

	const taken = new Set<string>();
	let fallbackId: string | undefined;

	for (const article of articles) {
		const label = `post "${article.title}"`;
		const slug = toSlug(article.slug);
		if (!slug) {
			report.skipped.push(`${label}: no usable address from "${article.slug}"`);
			continue;
		}
		if (taken.has(slug) || (await pageRepository.findBySlug('post', locale, slug))) {
			report.skipped.push(`${label}: there is already a post at /posts/${slug}`);
			continue;
		}
		taken.add(slug);

		const document = toDocument('article', [{ type: 'rich-text', content: { html: article.content } } as TPageElement]);
		if (!pageDocumentSchema.safeParse(document).success) {
			report.skipped.push(`${label}: the text is longer than a page can hold`);
			continue;
		}

		const published = article.status === 'published';
		const cover = article.thumbnail_url && sourceUrl.safeParse(article.thumbnail_url).success ? article.thumbnail_url : null;

		if (slug !== article.slug) report.notes.push(`${label}: address changed from "${article.slug}" to "${slug}"`);
		if (article.title.length > 200) report.notes.push(`${label}: title shortened to 200 characters`);
		if (article.thumbnail_url && !cover) report.notes.push(`${label}: cover picture address is not usable, left empty`);
		if (article.tags.length) report.notes.push(`${label}: tags are not kept (${article.tags.join(', ')})`);

		report.created.push(`${label} (${article.status})`);
		const categoryId =
			(article.category_id ? categoryIds.get(article.category_id) : undefined) ?? (fallbackId ??= await ensureCategory('Umum', 'umum'));
		if (dryRun) continue;

		const post = await postService.create({
			title: truncate(article.title, 200),
			slug,
			locale,
			category_id: categoryId,
			seo_description: truncate(article.excerpt?.trim() || plainText(article.content) || article.title, 180),
			cover_url: cover,
			// The old date strings are UTC, as the new column expects
			published_at: article.published_at ?? (published ? article.created_at : null),
			created_by: article.created_by ?? undefined,
			document,
		});
		if (published) await postService.publish(post.id);
	}
}

async function importGallery(report: TImportReport, dryRun: boolean) {
	const photos = await db.select().from(GalleriesTable).orderBy(asc(GalleriesTable.created_at));
	const items: TCollectionItem[] = [];

	for (const photo of photos) {
		if (!photo.url || !sourceUrl.safeParse(photo.url).success) {
			report.skipped.push(`photo "${photo.filename}": its address is not usable`);
			continue;
		}
		// The same file, not a copy of it
		items.push({ url: photo.url, name: photo.filename, caption: photo.alt_text ?? '', mime_type: photo.mime_type, size: photo.size });
	}

	for (let start = 0; start < items.length; start += MAX_ALBUM_ITEMS) {
		const number = start / MAX_ALBUM_ITEMS + 1;
		const slug = number === 1 ? 'galeri' : `galeri-${number}`;
		const title = number === 1 ? 'Galeri' : `Galeri ${number}`;
		const chosen = items.slice(start, start + MAX_ALBUM_ITEMS);

		const [existing] = await collectionRepository.findAll({ kind: 'album', locale: DEFAULT_CONTENT_LOCALE, slug, page: 1, limit: 1 });
		if (existing) {
			report.skipped.push(`album "${title}": there is already an album at /galleries/${slug}`);
			continue;
		}

		report.created.push(`album "${title}" (${chosen.length} photos)`);
		if (!dryRun) await albumService.create({ title, slug, locale: DEFAULT_CONTENT_LOCALE, status: 'published', items: chosen });
	}
}

async function createPage(report: TImportReport, dryRun: boolean, page: { title: string; slug: string; locale: TContentLocale; document: TPageDocument }) {
	const label = `page "${page.title}" (${page.locale}, /${page.slug})`;

	if (await pageRepository.findBySlug('page', page.locale, page.slug)) {
		report.skipped.push(`${label}: there is already a page at this address`);
		return;
	}
	if (!pageDocumentSchema.safeParse(page.document).success) {
		report.skipped.push(`${label}: the text is longer than a page can hold`);
		return;
	}

	report.created.push(label);
	if (dryRun) return;

	const created = await pageService.create({ ...page, is_home: false });
	await pageService.publish(created.id);
}

async function importFaqs(report: TImportReport, dryRun: boolean) {
	const faqs = await db.select().from(FaqsTable).orderBy(asc(FaqsTable.sort_order), asc(FaqsTable.created_at));

	for (const locale of new Set(faqs.map((faq) => faq.locale))) {
		if (!isContentLocale(locale)) {
			report.skipped.push(`FAQ in "${locale}": the site has no such language`);
			continue;
		}

		const items = faqs
			.filter((faq) => faq.locale === locale)
			.filter((faq) => {
				const fits = faq.question.length <= 300 && faq.answer.length <= 5000;
				if (!fits) report.skipped.push(`FAQ "${truncate(faq.question, 80)}": too long for an accordion`);
				return fits;
			})
			.map((faq) => ({ title: faq.question, text: faq.answer }));
		if (!items.length) continue;

		const accordions: TPageElement[] = [];
		for (let start = 0; start < items.length; start += MAX_ACCORDION_ITEMS) {
			accordions.push({ type: 'accordion', content: { items: items.slice(start, start + MAX_ACCORDION_ITEMS) } } as TPageElement);
		}

		const title = FAQ_TITLE[locale];
		const heading = { type: 'heading', content: { text: title, level: 1 } } as TPageElement;
		await createPage(report, dryRun, { title, slug: 'faq', locale, document: toDocument('faq', [heading, ...accordions]) });
	}
}

async function importLegalPages(report: TImportReport, dryRun: boolean) {
	const rows = await db
		.select()
		.from(AppSettingsTable)
		.where(inArray(AppSettingsTable.key, LEGAL_PAGES.map((page) => page.key)));

	for (const { key, slug, title } of LEGAL_PAGES) {
		for (const locale of CONTENT_LOCALES) {
			const html = rows.find((row) => row.key === key && row.locale === locale)?.value;
			if (typeof html !== 'string' || !(plainText(html) || html.includes('<img'))) continue;

			const heading = { type: 'heading', content: { text: title[locale], level: 1 } } as TPageElement;
			const text = { type: 'rich-text', content: { html } } as TPageElement;
			await createPage(report, dryRun, { title: title[locale], slug, locale, document: toDocument(slug, [heading, text]) });
		}
	}
}
