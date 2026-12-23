import { client, handleResponse } from '@/libs/api';
import type {
	TCategory,
	TCollection,
	TCollectionEntry,
	TCreateCategoryRequest,
	TCreateCollectionRequest,
	TPostCard,
	TSearchListing,
	TPublicCollection,
	TPublicCollectionPage,
	TUpdateCategoryRequest,
	TUpdateCollectionRequest,
	POST_SORTS,
} from '@/modules/page-builder/contracts';
import type { TContentLocale } from '@/contracts';
import { orNull } from './page.api';

/** Albums and download collections share their shape */
export type TCollectionKind = 'albums' | 'downloads';

const collections = (kind: TCollectionKind) =>
	kind === 'albums' ? client.api.v1.albums : (client.api.v1['download-collections'] as unknown as typeof client.api.v1.albums);

const categories = () => client.api.v1['post-categories'];

/** Undefined values would be sent as the word "undefined" */
const query = (params: object) =>
	Object.fromEntries(Object.entries(params).filter(([, value]) => value).map(([key, value]) => [key, String(value)]));

// The client types path parameters only, so bodies and queries are cast
type TWithJson<T> = { param: { id: string }; json: T };

// ---------- categories ----------

export const getCategories = (params: { locale?: string; search?: string }) =>
	handleResponse<TCategory[]>(categories().$get({ query: query(params) }));
export const createCategory = (json: TCreateCategoryRequest) => handleResponse<Omit<TCategory, 'post_count'>>(categories().$post({ json }));
export const updateCategory = (id: string, json: TUpdateCategoryRequest) =>
	handleResponse<Omit<TCategory, 'post_count'>>(categories()[':id'].$put({ param: { id }, json } as TWithJson<TUpdateCategoryRequest>));
export const deleteCategory = (id: string) => handleResponse<null>(categories()[':id'].$delete({ param: { id } }));

// ---------- collections ----------

export const getCollections = (kind: TCollectionKind, params: { page?: number; limit?: number; search?: string; status?: string }) =>
	handleResponse<TCollection[]>(collections(kind).$get({ query: query(params) }));
export const createCollection = (kind: TCollectionKind, json: TCreateCollectionRequest) =>
	handleResponse<TCollectionEntry>(collections(kind).$post({ json }));
export const updateCollection = (kind: TCollectionKind, id: string, json: TUpdateCollectionRequest) =>
	handleResponse<TCollectionEntry>(collections(kind)[':id'].$put({ param: { id }, json } as TWithJson<TUpdateCollectionRequest>));
export const deleteCollection = (kind: TCollectionKind, id: string) => handleResponse<null>(collections(kind)[':id'].$delete({ param: { id } }));

// ---------- public ----------

export type TPostListing = { posts: TPostCard[]; total: number; pages: number; category: string | null; category_slug: string | null };

export async function getPublicPosts(params: { locale?: TContentLocale; category?: string; page?: number; search?: string; sort?: (typeof POST_SORTS)[number]; per_page?: number }) {
	const args = { query: query(params) } as unknown as { query: Record<string, string> };

	return (await handleResponse<TPostListing>(client.api.v1.posts.public.$get(args))).data;
}

export async function getPublicSearch(params: { q: string; locale?: TContentLocale; page?: number; per_page?: number }) {
	const args = { query: query(params) } as unknown as Record<string, never>;

	return (await handleResponse<TSearchListing>(client.api.v1.pages.public.search.$get(args))).data;
}

export async function getPublicCollections(kind: TCollectionKind, locale: TContentLocale) {
	const args = { query: { locale } } as unknown as Record<string, never>;

	return (await handleResponse<TPublicCollection[]>(collections(kind).public.$get(args))).data;
}

export function getPublicCollection(kind: TCollectionKind, slug: string, locale?: TContentLocale) {
	const args = { param: { slug }, query: locale ? { locale } : {} } as { param: { slug: string } };

	return orNull(handleResponse<TPublicCollectionPage>(collections(kind).public.slug[':slug'].$get(args)));
}
