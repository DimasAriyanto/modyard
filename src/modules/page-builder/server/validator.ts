import { idParamSchema } from '@/contracts/common';
import {
	blockDataSchema,
	createAssetSchema,
	createTranslationSchema,
	createCategorySchema,
	createCollectionSchema,
	createPageSchema,
	createPostSchema,
	folderSchema,
	publicListQuerySchema,
	publicPageQuerySchema,
	savePageDocumentSchema,
	deleteAssetQuerySchema,
	updateAssetSchema,
	updateCategorySchema,
	updateCollectionSchema,
	updatePageSchema,
	updatePostSchema,
} from '../contracts';
import {
	applySitePackageSchema,
	sitePackagesQuerySchema,
	createMenuGroupSchema,
	informationSchema,
	menuReferenceQuerySchema,
	saveMenuItemsSchema,
	translateMenuGroupSchema,
	saveSeoSchema,
	siteQuerySchema,
	themeSchema,
	updateMenuGroupSchema,
} from '../site-contracts';
import { validateJson, validateParam, validateQuery } from '@/server/http/validators/helper';

export const createPageRequest = validateJson(createPageSchema);
export const updatePageRequest = validateJson(updatePageSchema);
export const createPostRequest = validateJson(createPostSchema);
export const updatePostRequest = validateJson(updatePostSchema);
export const savePageDocumentRequest = validateJson(savePageDocumentSchema);
export const blockDataRequest = validateJson(blockDataSchema);
export const createCategoryRequest = validateJson(createCategorySchema);
export const updateCategoryRequest = validateJson(updateCategorySchema);
export const createCollectionRequest = validateJson(createCollectionSchema);
export const updateCollectionRequest = validateJson(updateCollectionSchema);
export const folderRequest = validateJson(folderSchema);
export const createAssetRequest = validateJson(createAssetSchema);
export const updateAssetRequest = validateJson(updateAssetSchema);
export const translationRequest = validateJson(createTranslationSchema);
export const publicPageQuery = validateQuery(publicPageQuerySchema);
export const publicListQuery = validateQuery(publicListQuerySchema);
export const deleteAssetQuery = validateQuery(deleteAssetQuerySchema);
export const pageIdParam = validateParam(idParamSchema);
export const createMenuGroupRequest = validateJson(createMenuGroupSchema);
export const updateMenuGroupRequest = validateJson(updateMenuGroupSchema);
export const saveMenuItemsRequest = validateJson(saveMenuItemsSchema);
export const translateMenuGroupRequest = validateJson(translateMenuGroupSchema);
export const menuReferenceQuery = validateQuery(menuReferenceQuerySchema);
export const saveSeoRequest = validateJson(saveSeoSchema);
export const themeRequest = validateJson(themeSchema);
export const informationRequest = validateJson(informationSchema);
export const siteQuery = validateQuery(siteQuerySchema);
export const applySitePackageRequest = validateJson(applySitePackageSchema);
export const sitePackagesQuery = validateQuery(sitePackagesQuerySchema);
