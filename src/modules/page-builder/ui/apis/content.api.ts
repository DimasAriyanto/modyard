import { ApiError, client, handleResponse } from '@/libs/api';
import type {
	TCategory,
	TCollection,
	TCollectionEntry,
	TCreateAssetRequest,
	TCreateCategoryRequest,
	TCreateCollectionRequest,
	TFolderRequest,
	TMediaAsset,
	TMediaUsage,
	TMediaFolder,
	TPostCard,
	TPublicCollection,
	TPublicCollectionPage,
	TUpdateAssetRequest,
	TUpdateCategoryRequest,
	TUpdateCollectionRequest,
} from '@/modules/page-builder/contracts';
import type { TContentLocale } from '@/contracts';
import type { ApiSuccessResponse } from '@/types/api-response';
import { orNull } from './page.api';

/** Albums and download collections share their shape */
export type TCollectionKind = 'albums' | 'downloads';

const collections = (kind: TCollectionKind) =>
	kind === 'albums' ? client.api.v1.albums : (client.api.v1['download-collections'] as unknown as typeof client.api.v1.albums);

const categories = () => client.api.v1['post-categories'];
const media = () => client.api.v1.media;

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

// ---------- media library ----------

export const getAssets = (params: { page?: number; limit?: number; search?: string; folder_id?: string; images?: boolean }): Promise<ApiSuccessResponse<TMediaAsset[]>> =>
	handleResponse<TMediaAsset[]>(media().$get({ query: query(params) }));
export const createAsset = (json: TCreateAssetRequest) => handleResponse<TMediaAsset>(media().$post({ json }));
export const updateAsset = (id: string, json: TUpdateAssetRequest) =>
	handleResponse<TMediaAsset>(media()[':id'].$put({ param: { id }, json } as TWithJson<TUpdateAssetRequest>));
/** `force` deletes a file that pages still use; without it the server refuses and says which pages */
export const deleteAsset = (id: string, force = false) =>
	handleResponse<null>(media()[':id'].$delete({ param: { id }, query: force ? { force: 'true' } : {} } as unknown as { param: { id: string } }));
export const getAssetUsage = (id: string) => handleResponse<TMediaUsage[]>(media()[':id'].usage.$get({ param: { id } }));
export const getFolders = () => handleResponse<TMediaFolder[]>(media().folders.$get());
export const createFolder = (json: TFolderRequest) => handleResponse<TMediaFolder>(media().folders.$post({ json }));
export const renameFolder = (id: string, json: TFolderRequest) =>
	handleResponse<TMediaFolder>(media().folders[':id'].$put({ param: { id }, json } as TWithJson<TFolderRequest>));
export const deleteFolder = (id: string) => handleResponse<null>(media().folders[':id'].$delete({ param: { id } }));

const KIND_OF = { image: 'image', video: 'video' } as const;

/** Stores a file through the app's upload endpoint, then records it in the library */
export async function uploadToLibrary(file: File, folderId: string | null) {
	const kind = KIND_OF[file.type.split('/')[0] as keyof typeof KIND_OF] ?? 'document';
	const form = new FormData();
	form.append('file', file);
	form.append('folder', 'media');

	const response = await fetch(`/api/v1/uploads/${kind}`, { method: 'POST', body: form, credentials: 'include' });
	const body = await response.json().catch(() => null);
	if (!response.ok) {
		const reason = body?.errors?.details?.file?.[0] ?? body?.message ?? 'Upload failed';
		throw new ApiError(reason, response.status, body?.errors?.code ?? 'UPLOAD_ERROR', body?.errors?.type ?? 'UploadError');
	}

	return createAsset({ folder_id: folderId, name: file.name.slice(0, 255), url: body.data.url, path: body.data.path, mime_type: file.type, size: file.size });
}

// ---------- public ----------

export type TPostListing = { posts: TPostCard[]; total: number; pages: number; category: string | null; category_slug: string | null };

export async function getPublicPosts(params: { locale?: TContentLocale; category?: string; page?: number }) {
	const args = { query: query(params) } as unknown as { query: Record<string, string> };

	return (await handleResponse<TPostListing>(client.api.v1.posts.public.$get(args))).data;
}

export async function getPublicCollections(kind: TCollectionKind, locale: TContentLocale) {
	const args = { query: { locale } } as unknown as Record<string, never>;

	return (await handleResponse<TPublicCollection[]>(collections(kind).public.$get(args))).data;
}

export function getPublicCollection(kind: TCollectionKind, slug: string, locale?: TContentLocale) {
	const args = { param: { slug }, query: locale ? { locale } : {} } as { param: { slug: string } };

	return orNull(handleResponse<TPublicCollectionPage>(collections(kind).public.slug[':slug'].$get(args)));
}
