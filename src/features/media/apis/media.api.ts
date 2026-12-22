import { ApiError, client, handleResponse } from '@/libs/api';
import type { TCreateAssetRequest, TFolderRequest, TMediaAsset, TMediaFolder, TMediaUsage, TUpdateAssetRequest } from '@/contracts/media';
import type { ApiSuccessResponse } from '@/types/api-response';

const media = () => client.api.v1.media;

/** Undefined values would be sent as the word "undefined" */
const query = (params: object) =>
	Object.fromEntries(Object.entries(params).filter(([, value]) => value).map(([key, value]) => [key, String(value)]));

// The client types path parameters only, so bodies and queries are cast
type TWithJson<T> = { param: { id: string }; json: T };

export const getAssets = (params: { page?: number; limit?: number; search?: string; folder_id?: string; images?: boolean }): Promise<ApiSuccessResponse<TMediaAsset[]>> =>
	handleResponse<TMediaAsset[]>(media().$get({ query: query(params) }));
export const createAsset = (json: TCreateAssetRequest) => handleResponse<TMediaAsset>(media().$post({ json }));
export const updateAsset = (id: string, json: TUpdateAssetRequest) =>
	handleResponse<TMediaAsset>(media()[':id'].$put({ param: { id }, json } as TWithJson<TUpdateAssetRequest>));
/** `force` deletes a file that something still uses; without it the server refuses and says what */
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
