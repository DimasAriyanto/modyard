import { ApiError, client, handleResponse } from '@/libs/api';
import type {
	TBlockData,
	TBlockDataRequest,
	TCreatePageRequest,
	TCreatePostRequest,
	TEntryType,
	TPage,
	TPageSummary,
	TPublicPage,
	TSystemPage,
	TSystemPageRole,
	TPublicPost,
	TSavePageDocumentRequest,
	TUpdatePageRequest,
	TUpdatePostRequest,
} from '@/modules/page-builder/contracts';
import type { TApplySitePackageRequest, TSitePackagePlan, TSitePackageResult } from '@/modules/page-builder/site-contracts';
import type { TContentLocale } from '@/contracts';
import type { TCatalogItem, TCatalogSourceOptions } from '@/contracts/catalog';
import type { ApiSuccessResponse } from '@/types/api-response';

const pages = () => client.api.v1.pages;

/** Pages and posts have the same endpoints under different paths, so one set of types serves both */
const entries = (type: TEntryType) => (type === 'post' ? (client.api.v1.posts as unknown as typeof client.api.v1.pages) : pages());

export type TEntryListParams = { page?: number; limit?: number; search?: string; status?: string; category_id?: string };

export async function getPages(type: TEntryType, params?: TEntryListParams): Promise<ApiSuccessResponse<TPageSummary[]>> {
	// Undefined values would be sent as the word "undefined"
	const query = Object.fromEntries(Object.entries(params ?? {}).filter(([, value]) => value)) as Record<string, string>;

	return handleResponse<TPageSummary[]>(entries(type).$get({ query }));
}

export async function getPage(type: TEntryType, id: string): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(entries(type)[':id'].$get({ param: { id } }));
}

export async function createPage(data: TCreatePageRequest): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(pages().$post({ json: data }));
}

export async function createPost(data: TCreatePostRequest): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(client.api.v1.posts.$post({ json: data }));
}

export async function updatePage(id: string, data: TUpdatePageRequest): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(pages()[':id'].$put({ param: { id }, json: data } as { param: { id: string }; json: TUpdatePageRequest }));
}

export async function updatePost(id: string, data: TUpdatePostRequest): Promise<ApiSuccessResponse<TPage>> {
	const args = { param: { id }, json: data } as { param: { id: string }; json: TUpdatePostRequest };

	return handleResponse<TPage>(client.api.v1.posts[':id'].$put(args));
}

export async function savePageDocument(type: TEntryType, id: string, data: TSavePageDocumentRequest): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(
		entries(type)[':id'].document.$put({ param: { id }, json: data } as { param: { id: string }; json: TSavePageDocumentRequest }),
	);
}

export async function createTranslation(type: TEntryType, id: string, locale: TContentLocale): Promise<ApiSuccessResponse<TPage>> {
	const args = { param: { id }, json: { locale } } as { param: { id: string } };

	return handleResponse<TPage>(entries(type)[':id'].translations.$post(args as Parameters<ReturnType<typeof entries>[':id']['translations']['$post']>[0]));
}

export async function publishPage(type: TEntryType, id: string): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(entries(type)[':id'].publish.$post({ param: { id } }));
}

export async function unpublishPage(type: TEntryType, id: string): Promise<ApiSuccessResponse<TPage>> {
	return handleResponse<TPage>(entries(type)[':id'].unpublish.$post({ param: { id } }));
}

export async function deletePage(type: TEntryType, id: string): Promise<ApiSuccessResponse<null>> {
	return handleResponse<null>(entries(type)[':id'].$delete({ param: { id } }));
}

export async function getBlockData(data: TBlockDataRequest): Promise<TBlockData> {
	const response = await handleResponse<TBlockData>(pages().blocks.$post({ json: data } as { json: TBlockDataRequest }));

	return response.data;
}

// ---------- public ----------

/** `null` instead of an error on 404, so the page can call notFound() */
export async function orNull<T>(request: Promise<ApiSuccessResponse<T>>): Promise<T | null> {
	try {
		return (await request).data;
	} catch (error) {
		if (error instanceof ApiError && error.isNotFound()) return null;
		throw error;
	}
}

export async function getPublicHomePage(locale: TContentLocale): Promise<TPublicPage | null> {
	const { data } = await handleResponse<TPublicPage | null>(pages().public.home.$get({ query: { locale } }));

	return data;
}

/** `null` until the system page is published, so the caller falls back to the built-in one */
export async function getPublicSystemPage(role: TSystemPageRole, locale?: TContentLocale) {
	const args = { param: { role }, query: locale ? { locale } : {} } as { param: { role: string } };
	const { data } = await handleResponse<Pick<TPublicPage, 'title' | 'locale' | 'document' | 'blocks'> | null>(pages().public.system[':role'].$get(args));

	return data;
}

export async function getPublicPage(slug: string, locale?: TContentLocale): Promise<TPublicPage | null> {
	// The client types only the path parameter, the query is passed through all the same
	const args = { param: { slug }, query: locale ? { locale } : {} } as { param: { slug: string } };

	return orNull(handleResponse<TPublicPage>(pages().public.slug[':slug'].$get(args)));
}

export async function getPublicPost(slug: string, locale?: TContentLocale): Promise<TPublicPost | null> {
	const args = { param: { slug }, query: locale ? { locale } : {} } as { param: { slug: string } };

	return orNull(handleResponse<TPublicPost>(client.api.v1.posts.public.slug[':slug'].$get(args)));
}

/** Every site package, and what it would do in this language */
export const getSitePackages = (locale: TContentLocale) => handleResponse<TSitePackagePlan[]>(pages().packages.$get({ query: { locale } }));

export const applySitePackage = (data: TApplySitePackageRequest) => handleResponse<TSitePackageResult>(pages().packages.apply.$post({ json: data }));

export const addPageToMenu = (id: string) => handleResponse<{ added: number }>(pages()[':id'].menu.$post({ param: { id } }));

export const getCatalogSources = () => handleResponse<TCatalogSourceOptions[]>(pages()['catalog-sources'].$get());

export const getCatalogSitemap = async () => (await handleResponse<{ path: string; updated_at: string }[]>(pages().public['catalog-sitemap'].$get())).data;

export async function getPublicCatalogItem(source: string, id: string): Promise<TCatalogItem | null> {
	const args = { param: { source, id } } as { param: { source: string; id: string } };

	return orNull(handleResponse<TCatalogItem>(pages().public.catalog[':source'][':id'].$get(args)));
}

export const getSystemPages = () => handleResponse<TSystemPage[]>(pages().system.$get());
