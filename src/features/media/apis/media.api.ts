import { client, handleResponse } from '@/libs/api';
import { upload, uploadKindOf } from '@/features/upload/apis/upload.api';
import type { TDeleteUnusedResult, TFolderRequest, TMediaAsset, TMediaFolder, TMediaUsage, TUpdateAssetRequest } from '@/contracts/media';
import type { TStockSearchQuery, TStockSearchResult } from '@/contracts/stock-photo';
import type { ApiSuccessResponse } from '@/types/api-response';

const media = () => client.api.v1.media;

/** Undefined values would be sent as the word "undefined" */
const query = (params: object) =>
	Object.fromEntries(Object.entries(params).filter(([, value]) => value).map(([key, value]) => [key, String(value)]));

// The client types path parameters only, so bodies and queries are cast
type TWithJson<T> = { param: { id: string }; json: T };

export const getAssets = (params: { page?: number; limit?: number; search?: string; folder_id?: string; images?: boolean; unused?: boolean }): Promise<ApiSuccessResponse<TMediaAsset[]>> =>
	handleResponse<TMediaAsset[]>(media().$get({ query: query(params) }));
export const updateAsset = (id: string, json: TUpdateAssetRequest) =>
	handleResponse<TMediaAsset>(media()[':id'].$put({ param: { id }, json } as TWithJson<TUpdateAssetRequest>));
/** `force` deletes a file that something still uses; without it the server refuses and says what */
export const deleteAsset = (id: string, force = false) =>
	handleResponse<null>(media()[':id'].$delete({ param: { id }, query: force ? { force: 'true' } : {} } as unknown as { param: { id: string } }));
/** Deletes files from the list of unused ones; the server skips any that has been used or is too recent since the list was shown */
export const deleteUnusedAssets = (ids: string[]) => handleResponse<TDeleteUnusedResult>(media()['delete-unused'].$post({ json: { ids } }));
export const getAssetUsage = (id: string) => handleResponse<TMediaUsage[]>(media()[':id'].usage.$get({ param: { id } }));
export const getFolders = () => handleResponse<TMediaFolder[]>(media().folders.$get());
export const createFolder = (json: TFolderRequest) => handleResponse<TMediaFolder>(media().folders.$post({ json }));
export const renameFolder = (id: string, json: TFolderRequest) =>
	handleResponse<TMediaFolder>(media().folders[':id'].$put({ param: { id }, json } as TWithJson<TFolderRequest>));
export const deleteFolder = (id: string) => handleResponse<null>(media().folders[':id'].$delete({ param: { id } }));

/** Stores a file in the library, in the folder being looked at. The answer says if the same file was already there */
export const uploadToLibrary = (file: File, folderId: string | null) => upload(uploadKindOf(file), { file, folder: 'media', library_folder_id: folderId });

export const getStockStatus = () => handleResponse<{ enabled: boolean }>(media().stock.status.$get());
export const searchStockPhotos = (params: TStockSearchQuery) =>
	handleResponse<TStockSearchResult>(media().stock.search.$get({ query: { query: params.query, page: String(params.page) } }));
/** Tells the photo service a photo is being used, which it asks for each time */
export const trackStockPhotoUse = (id: string) => handleResponse<{ id: string }>(media().stock.use.$post({ json: { id } }));
