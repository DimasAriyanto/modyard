import { isDeepStrictEqual } from 'node:util';
import { ConflictError, NotFoundError } from '@/server/errors';
import { db } from '@/server/databases/client';
import { DEFAULT_CONTENT_LOCALE, localizePath, type TContentLocale } from '@/i18n/config';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { cleanTable } from '../elements/table/cells';
import { blankToNull, slugify } from '@/libs/string';
import {
	baseSlugSchema,
	mapElements,
	type POST_SORTS,
	slugSchema,
	type TContentStatus,
	type TCreatePageRequest,
	type TCreatePostRequest,
	type TEntryType,
	type TPageDocument,
	type TPostCard,
	type TSearchListing,
	type TSavePageDocumentRequest,
	type TUpdatePageRequest,
	type TUpdatePostRequest,
} from '../contracts';
import { resolveBlocks, toPostCard } from './blocks';
import { convertDocumentText } from '@/modules/page-builder/text-convert';
import { searchTerms, searchTextOf, snippetOf } from '../search-text';
import { addressesOf, entryPath, getDefaultLocale } from './addresses';
import { categoryRepository } from './content-repository';
import { pageRepository, type TEntryFilter } from './repository';
import { redirectService } from './redirect-service';
import { resolveSeo } from './site-service';
import { seoRepository } from './site-repository';
import type { TSelectPage } from './schema';

type TCreateEntry = Partial<TCreatePageRequest> &
	Partial<TCreatePostRequest> & { title: string; locale: TCreatePageRequest['locale']; document?: TPageDocument; created_by?: string };
type TUpdateEntry = TUpdatePageRequest & TUpdatePostRequest & { updated_by?: string };

/** Empty paragraphs at the end of a text were added by the editor, not typed, and show as blank space */
const dropTrailingEmptyParagraphs = (html: string) => html.replace(/(<p[^>]*>(\s|<br\s*\/?>)*<\/p>\s*)+$/, '');

/** Text is the only HTML in a document; strip anything the editor cannot produce. Older kinds of text are saved as Text */
function sanitizeDocument(input: TPageDocument): TPageDocument {
	const document = convertDocumentText(input);

	return {
		sections: document.sections.map((section) => ({
			...section,
			columns: section.columns.map((column) => ({
				...column,
				elements: mapElements(column.elements, (element) =>
					element.type === 'text'
						? { ...element, content: { html: dropTrailingEmptyParagraphs(sanitizeHtml(element.content.html)) } }
						: element.type === 'table'
							? { ...element, content: cleanTable(element.content) }
							: element.type === 'accordion'
								? { ...element, content: { ...element.content, items: element.content.items.map((item) => (item.html === undefined ? item : { ...item, html: dropTrailingEmptyParagraphs(sanitizeHtml(item.html)) })) } }
								: element.type === 'tabs'
									? { ...element, content: { ...element.content, items: element.content.items.map((item) => ({ ...item, html: dropTrailingEmptyParagraphs(sanitizeHtml(item.html)) })) } }
									: element,
				),
			})),
		})),
	};
}

export function resolveSlug(slug: string | undefined, title: string, schema: typeof baseSlugSchema = slugSchema) {
	if (slug) return slug;

	const parsed = schema.safeParse(slugify(title).replace(/_/g, '-').slice(0, 120).replace(/-+$/, ''));
	if (!parsed.success) {
		throw new ConflictError('Cannot make an address from this title, please type one');
	}

	return parsed.data;
}

/** Pages and posts are the same kind of record: this serves one of the two */
class EntryService {
	constructor(
		private readonly type: TEntryType,
		private readonly noun: string,
	) {}

	async getAll({ page = 1, limit = 10, ...filter }: Omit<TEntryFilter, 'type'> & { page?: number; limit?: number }) {
		const where = { ...filter, type: this.type };
		const [groups, total] = await Promise.all([pageRepository.findGroups({ ...where, page, limit }), pageRepository.countGroups(where)]);
		const rows = await pageRepository.findByGroups(groups);

		// One entry per content, shown in the default language when it has that one
		const data = groups.map((group) => {
			const translations = rows.filter((row) => row.translation_group === group);

			return { ...(translations.find((row) => row.locale === DEFAULT_CONTENT_LOCALE) ?? translations[0]), translations };
		});

		return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getById(id: string) {
		return this.present(await this.findOrFail(id));
	}

	async create(data: TCreateEntry) {
		const slug = this.slug(data.slug, data.title);
		await this.assertSlugAvailable(data.locale, slug);
		await this.assertCategory(data.category_id, data.locale);
		const isHome = this.type === 'page' && !!data.is_home;
		// The same address in another language is the same content
		const group = await pageRepository.findTwinGroup(this.type, data.locale, slug);

		const page = await db.transaction(async (tx) => {
			if (isHome) await pageRepository.clearHome(data.locale, null, tx);
			// A redirect from the address of a new page would only hide it
			await redirectService.releaseAddress(tx, data.locale, entryPath({ type: this.type, slug, is_home: false }));

			return pageRepository.create(
				{
					type: this.type,
					locale: data.locale,
					translation_group: group,
					title: data.title,
					slug,
					is_home: isHome,
					category_id: data.category_id ?? null,
					cover_url: blankToNull(data.cover_url),
					published_at: data.published_at ?? null,
					seo_description: blankToNull(data.seo_description),
					document: sanitizeDocument(data.document ?? { sections: [] }),
					created_by: data.created_by,
					updated_by: data.created_by,
				},
				tx,
			);
		});

		return this.present(page);
	}

	/** A draft copy in another language, ready to be translated */
	async createTranslation(id: string, locale: TCreatePageRequest['locale'], userId?: string) {
		const source = await this.findOrFail(id);
		if (source.system_role) throw new ConflictError('A system page already has a version in every language');
		const siblings = await pageRepository.findByGroups([source.translation_group]);
		if (siblings.some((row) => row.locale === locale)) {
			throw new ConflictError(`This ${this.type} already has a version in that language`);
		}

		// The same address when it is free, as most are not translated
		const slug = (await pageRepository.findBySlug(this.type, locale, source.slug)) ? `${source.slug.slice(0, 110)}-${locale}` : source.slug;
		await this.assertSlugAvailable(locale, slug);

		// A category belongs to one language: take its version in the new one, else the one with the same address
		const category = source.category_id ? await categoryRepository.findById(source.category_id) : undefined;
		const twin = category
			? ((await categoryRepository.findInLocale(category.id, locale)) ?? (await categoryRepository.findBySlug(locale, category.slug)))
			: undefined;

		const page = await pageRepository.create({
			type: this.type,
			locale,
			translation_group: source.translation_group,
			title: source.title,
			slug,
			// Only when that language has no home page yet, so none loses its place
			is_home: source.is_home && !(await pageRepository.findHomeId(locale)),
			category_id: twin?.id ?? null,
			cover_url: source.cover_url,
			published_at: source.published_at,
			seo_description: source.seo_description,
			document: source.document,
			created_by: userId,
			updated_by: userId,
		});

		return this.present(page);
	}

	/** Title and description reach visitors on the next publish; everything else at once */
	async update(id: string, data: TUpdateEntry) {
		const current = await this.findOrFail(id);
		// A system page keeps the address and language that give it its role; its words and look are free
		if (current.system_role && ((data.slug !== undefined && data.slug !== current.slug) || (data.locale !== undefined && data.locale !== current.locale) || data.is_home)) {
			throw new ConflictError('A system page keeps its address and language');
		}
		const locale = data.locale ?? current.locale;
		const slug = data.slug === undefined ? current.slug : this.slug(data.slug, data.title ?? current.title);
		const isHome = this.type === 'page' && (data.is_home ?? current.is_home);
		await this.assertSlugAvailable(locale, slug, id);
		if (locale !== current.locale && (await pageRepository.findByGroups([current.translation_group])).some((row) => row.locale === locale)) {
			throw new ConflictError(`This ${this.type} already has a version in that language`);
		}
		await this.assertCategory(data.category_id, locale);

		const page = await db.transaction(async (tx) => {
			if (isHome) await pageRepository.clearHome(locale, id, tx);
			// Visitors and search engines that know the old address are sent to the new one. Only for what was once public
			const was = entryPath(current);
			const now = entryPath({ ...current, slug });
			if (locale === current.locale && !current.is_home && !isHome && now !== was) {
				if (data.create_redirect !== false && current.published_version) {
					await redirectService.followMove(tx, { locale, from: was, to: now, userId: data.updated_by });
				} else {
					await redirectService.releaseAddress(tx, locale, now);
				}
			}

			return pageRepository.update(
				id,
				{
					locale,
					slug,
					is_home: isHome,
					title: data.title,
					category_id: data.category_id,
					cover_url: data.cover_url === undefined ? undefined : blankToNull(data.cover_url),
					published_at: data.published_at === undefined ? undefined : data.published_at,
					seo_description: data.seo_description === undefined ? undefined : blankToNull(data.seo_description),
					updated_by: data.updated_by,
				},
				tx,
			);
		});

		return data.status && data.status !== page.status ? this.setStatus(id, data.status, data.updated_by) : this.present(page);
	}

	async saveDocument(id: string, data: TSavePageDocumentRequest & { updated_by?: string }) {
		await this.findOrFail(id);

		const page = await db.transaction(async (tx) => {
			const current = await pageRepository.lockById(id, tx);
			if (!current) throw new NotFoundError(this.noun);
			if (current.revision !== data.revision) {
				throw new ConflictError(`This ${this.type} was changed somewhere else. Reload it before saving.`);
			}

			return pageRepository.update(
				id,
				{ document: sanitizeDocument(data.document), revision: current.revision + 1, updated_by: data.updated_by },
				tx,
			);
		});

		return this.present(page);
	}

	async publish(id: string, userId?: string) {
		await this.findOrFail(id);

		const page = await db.transaction(async (tx) => {
			const current = await pageRepository.lockById(id, tx);
			if (!current) throw new NotFoundError(this.noun);
			if (current.document.sections.length === 0) {
				throw new ConflictError('Add at least one section before publishing');
			}

			const version = await pageRepository.nextVersion(id, tx);
			await pageRepository.createVersion(
				{
					page_id: id,
					version,
					title: current.title,
					seo_description: current.seo_description,
					document: current.document,
					search_text: searchTextOf(current),
					created_by: userId,
				},
				tx,
			);

			return pageRepository.update(
				id,
				{
					status: 'published',
					published_version: version,
					published_at: current.published_at ?? new Date().toISOString(),
					updated_by: userId,
				},
				tx,
			);
		});

		return this.present(page);
	}

	async unpublish(id: string, userId?: string) {
		return this.setStatus(id, 'draft', userId);
	}

	async remove(id: string) {
		if ((await this.findOrFail(id)).system_role) throw new ConflictError('A system page cannot be deleted; unpublish it to show the default again');
		await pageRepository.delete(id);
		await seoRepository.deleteForTarget(id);
	}

	/** `null` when nothing is published at that address */
	async getPublic(target: { slug: string } | { home: true }, locale?: string) {
		const found = await this.findPublic(target, locale);
		if (!found) return null;

		const { id, title, slug, locale: language, is_home, seo_description, published_at, document } = found;
		const [blocks, seo, addresses] = await Promise.all([resolveBlocks(document, language), resolveSeo(language, this.type, id), this.addresses(found)]);

		return { title, slug, locale: language, is_home, seo_description, published_at, document, blocks, seo, ...addresses };
	}

	/** The visitor's language, else the default one. `null` while no version is published, so the website keeps its built-in page */
	async getPublicSystem(role: string, locale?: string) {
		const rows = await pageRepository.findPublishedSystem(role);
		const found = rows.find((row) => row.locale === locale) ?? rows.find((row) => row.locale === DEFAULT_CONTENT_LOCALE) ?? rows[0];
		if (!found) return null;

		return { title: found.title, locale: found.locale, document: found.document, blocks: await resolveBlocks(found.document, found.locale) };
	}

	/** A post also carries what its own page shows around the content */
	async getPublicPost(slug: string, locale?: string) {
		const found = await this.findPublic({ slug }, locale);
		if (!found) return null;

		// eslint-disable-next-line @typescript-eslint/no-unused-vars -- left out of the public answer
		const { id, translation_group: _group, category_id, category_name, category_slug, cover_url, ...post } = found;
		const defaultLocale = await getDefaultLocale();
		const related = await pageRepository.findPublishedPosts({ locale: post.locale, category_id: category_id ?? undefined, excludeId: id, limit: 3 });

		return {
			...post,
			blocks: await resolveBlocks(post.document, post.locale, { id, category_id }),
			seo: await resolveSeo(post.locale, 'post', id),
			...(await this.addresses(found)),
			cover_url,
			category: category_name && category_slug ? { name: category_name, slug: category_slug } : null,
			related: related.rows.map((row) => toPostCard(row, defaultLocale)),
		};
	}

	/** Where the content lives in each of its languages, for the links between them and for search engines */
	private async addresses(found: Awaited<ReturnType<typeof pageRepository.findPublished>>[number]) {
		const versions = await pageRepository.findPublished(this.type, { group: found.translation_group });
		const { at, alternates } = await addressesOf(versions, (version) => entryPath({ type: this.type, ...version }));

		return { path: at(found).path, alternates };
	}

	/**
	 * The visitor's language, else the default one, else whatever exists. An address of another
	 * language leads to the visitor's version, which may have its own
	 */
	private async findPublic(target: { slug: string } | { home: true }, locale?: string) {
		const rows = await pageRepository.findPublished(this.type, target);
		const exact = rows.find((row) => row.locale === locale);
		if (exact) return exact;

		const fallback = rows.find((row) => row.locale === DEFAULT_CONTENT_LOCALE) ?? rows[0];
		if (!fallback || !locale || !('slug' in target)) return fallback;

		const versions = await pageRepository.findPublished(this.type, { group: fallback.translation_group });

		return versions.find((row) => row.locale === locale) ?? fallback;
	}

	private async setStatus(id: string, status: TContentStatus, userId?: string) {
		await this.findOrFail(id);
		if (status === 'published') return this.publish(id, userId);

		return this.present(await pageRepository.update(id, { status, updated_by: userId }));
	}

	private slug(slug: string | undefined, title: string) {
		// Posts live under /posts, so no address of the app can clash with theirs
		return resolveSlug(slug, title, this.type === 'post' ? baseSlugSchema : slugSchema);
	}

	private async present(page: TSelectPage) {
		const published = page.published_version ? await pageRepository.findVersion(page.id, page.published_version) : null;
		const changed =
			!published ||
			published.title !== page.title ||
			published.seo_description !== page.seo_description ||
			!isDeepStrictEqual(published.document, page.document);

		const translations = await pageRepository.findByGroups([page.translation_group]);

		return { ...page, translations, has_unpublished_changes: page.status !== 'published' || changed };
	}

	private async findOrFail(id: string) {
		const page = await pageRepository.findById(id);
		if (!page || page.type !== this.type) throw new NotFoundError(this.noun);

		return page;
	}

	private async assertSlugAvailable(locale: string, slug: string, excludeId?: string) {
		const existing = await pageRepository.findBySlug(this.type, locale, slug);
		if (existing && existing.id !== excludeId) {
			throw new ConflictError(`Another ${this.type} already uses this address`);
		}
	}

	private async assertCategory(id: string | null | undefined, locale: string) {
		if (!id) return;

		const category = await categoryRepository.findById(id);
		if (!category || category.locale !== locale) throw new ConflictError('Choose a category of the same language');
	}
}

export const pageService = new EntryService('page', 'Page');
export const postService = new EntryService('post', 'Post');

/** The published posts of a language, with the category they were filtered by */
/**
 * The category an address means for a visitor. Like a page, an address of another language
 * leads to the version in the chosen one, and without a choice it is shown as it is.
 */
async function findListedCategory(slug: string, locale?: string) {
	const matches = await categoryRepository.findAllBySlug(slug);
	const exact = matches.find((row) => row.locale === (locale ?? DEFAULT_CONTENT_LOCALE));
	if (exact) return exact;

	const [other] = matches;
	if (!other || !locale) return other;

	return categoryRepository.findInLocale(other.id, locale);
}

export async function listPublicPosts({ locale, category, page = 1, limit = 9, search, sort }: { locale?: string; category?: string; page?: number; limit?: number; search?: string; sort?: (typeof POST_SORTS)[number] }) {
	const chosen = category ? await findListedCategory(category, locale) : undefined;
	if (category && !chosen) return { posts: [] as TPostCard[], total: 0, pages: 0, category: null, category_slug: null };

	const language = chosen?.locale ?? locale ?? DEFAULT_CONTENT_LOCALE;
	const { rows, total } = await pageRepository.findPublishedPosts({ locale: language, category_id: chosen?.id, search: search || undefined, sort, limit, offset: (page - 1) * limit });

	const defaultLocale = await getDefaultLocale();

	return { posts: rows.map((row) => toPostCard(row, defaultLocale)), total, pages: Math.ceil(total / limit), category: chosen?.name ?? null, category_slug: chosen?.slug ?? null };
}

const SEARCH_PAGE_SIZE = 10;
const MAX_SEARCH_PAGE_SIZE = 20;

/** Published pages and posts of the visitor's language that hold the words typed, with the piece of text that matches */
export async function searchPublic({ locale, query, page = 1, limit = SEARCH_PAGE_SIZE }: { locale?: string; query?: string; page?: number; limit?: number }): Promise<TSearchListing> {
	const terms = searchTerms(query ?? '');
	const size = Math.min(Math.max(limit, 1), MAX_SEARCH_PAGE_SIZE);
	const language = locale ?? DEFAULT_CONTENT_LOCALE;
	const { rows, total } = await pageRepository.searchPublished({ locale: language, terms, limit: size, offset: (Math.max(page, 1) - 1) * size });
	const defaultLocale = await getDefaultLocale();

	return {
		results: rows.map((row) => ({
			title: row.title,
			kind: row.type === 'post' ? 'post' : 'page',
			path: localizePath(entryPath(row), row.locale as TContentLocale, defaultLocale),
			snippet: snippetOf(row.search_text, terms),
			locale: row.locale,
		})),
		total,
		pages: Math.ceil(total / size),
	};
}
