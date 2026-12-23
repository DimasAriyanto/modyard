/** Fills in the blocks that show content kept elsewhere */
import { localizePath, type TContentLocale } from '@/i18n/config';
import { findCatalogSource } from '@/server/catalog';
import { getDefaultLocale } from './addresses';
import { flattenElements, type TBlockData, type TPageDocument, type TPostCard, type TPublicCollection } from '../contracts';
import { categoryRepository, collectionRepository } from './content-repository';
import { formService } from './form-service';
import { pageRepository } from './repository';
import type { CollectionsTable } from './schema';

type TPostRow = Awaited<ReturnType<typeof pageRepository.findPublishedPosts>>['rows'][number];

export const toPostCard = ({ category_name, category_slug, ...post }: TPostRow, defaultLocale: TContentLocale): TPostCard => ({
	...post,
	path: localizePath(`/posts/${post.slug}`, post.locale as TContentLocale, defaultLocale),
	category: category_name && category_slug ? { name: category_name, slug: category_slug } : null,
});

export const toPublicCollection = (row: typeof CollectionsTable.$inferSelect): TPublicCollection => ({
	id: row.id,
	locale: row.locale,
	title: row.title,
	slug: row.slug,
	subtitle: row.subtitle,
	description: row.description,
	activity_date: row.activity_date,
	location: row.location,
	items: row.items,
});

export const isId = (value: string) => /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);

/** Only published content, whoever asks: the editor shows what visitors will get */
/** `post` is given when the document is a post, which is what a related-posts block is related to */
export async function resolveBlocks(document: TPageDocument, locale: string, post?: { id: string; category_id: string | null }): Promise<TBlockData> {
	const data: TBlockData = {};
	const defaultLocale = await getDefaultLocale();
	const forms = document.sections
		.flatMap((section) => section.columns ?? [])
		.flatMap((column) => flattenElements(column.elements))
		.filter((element) => element.type === 'form' && isId(element.content.form_id));

	await Promise.all(
		forms.map(async (element) => {
			const form = element.type === 'form' ? await formService.getPublic(element.content.form_id) : null;
			if (form) data[element.id] = { form };
		}),
	);

	await Promise.all(
		document.sections.map(async ({ id, block }) => {
			if (block?.type === 'latest-posts') {
				// A page copied from another language still names that language's category
				const category_id = isId(block.category_id) ? ((await categoryRepository.findInLocale(block.category_id, locale))?.id ?? block.category_id) : undefined;
				const { rows } = await pageRepository.findPublishedPosts({ locale, category_id, limit: block.limit });
				data[id] = { posts: rows.map((row) => toPostCard(row, defaultLocale)) };
				return;
			}

			if (block?.type === 'post-list') {
				const [first, categories] = await Promise.all([pageRepository.findPublishedPosts({ locale, limit: block.perPage }), pageRepository.findCategoriesWithPosts(locale)]);
				data[id] = { listing: { posts: first.rows.map((row) => toPostCard(row, defaultLocale)), total: first.total, pages: Math.ceil(first.total / block.perPage), locale, categories } };
				return;
			}

			if (block?.type === 'related-posts') {
				// Without a post, or one without a category, there is nothing it is related to
				if (!post?.category_id) return;

				const { rows } = await pageRepository.findPublishedPosts({ locale, category_id: post.category_id, excludeId: post.id, limit: block.limit });
				data[id] = { posts: rows.map((row) => toPostCard(row, defaultLocale)) };
				return;
			}

			if (block?.type === 'catalog') {
				const ids = block.item_ids.filter(isId);
				const source = findCatalogSource(block.source);
				if (!source || ids.length === 0) return;

				const found = new Map((await source.resolve(ids)).map((item) => [item.id, item]));
				data[id] = { items: ids.flatMap((itemId) => found.get(itemId) ?? []) };
				return;
			}

			const kind = block?.type === 'album' ? 'album' : block?.type === 'downloads' ? 'download' : null;
			const collectionId = block?.type === 'album' ? block.album_id : block?.type === 'downloads' ? block.collection_id : '';
			if (!kind || !isId(collectionId)) return;

			const row = await collectionRepository.findById(kind, collectionId);
			if (!row) return;
			// A page copied from another language shows this language's version, once it is published
			const versions = row.locale === locale ? [] : await collectionRepository.findByGroups([row.translation_group]);
			const shown = versions.find((item) => item.locale === locale && item.status === 'published') ?? row;
			if (shown.status === 'published') data[id] = { collection: toPublicCollection(shown) };
		}),
	);

	return data;
}
