import { Hono } from 'hono';
import { albumsController, categoriesController, downloadsController, mediaController, pagesController, postsController, sitePackagesController } from './controller';
import { dashboardController, menusController, seoController, siteController } from './site-controller';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import {
	blockDataRequest,
	createAssetRequest,
	deleteAssetQuery,
	createCategoryRequest,
	createCollectionRequest,
	applySitePackageRequest,
	createPageRequest,
	createPostRequest,
	folderRequest,
	pageIdParam,
	publicListQuery,
	publicPageQuery,
	translationRequest,
	savePageDocumentRequest,
	updateAssetRequest,
	updateCategoryRequest,
	updateCollectionRequest,
	updatePageRequest,
	updatePostRequest,
	createMenuGroupRequest,
	informationRequest,
	menuReferenceQuery,
	saveMenuItemsRequest,
	translateMenuGroupRequest,
	saveSeoRequest,
	sitePackagesQuery,
	siteQuery,
	themeRequest,
	updateMenuGroupRequest,
} from './validator';

const page = { view: checkPermission('menu.page.view'), manage: checkPermission('menu.page.manage') };
const post = { view: checkPermission('menu.post.view'), manage: checkPermission('menu.post.manage') };
const album = { view: checkPermission('menu.album.view'), manage: checkPermission('menu.album.manage') };
const download = { view: checkPermission('menu.download.view'), manage: checkPermission('menu.download.manage') };
const form = { manage: checkPermission('menu.form.manage') };
const media = { view: checkPermission('menu.media.view'), manage: checkPermission('menu.media.manage') };

const navigation = { view: checkPermission('menu.navigation.view'), manage: checkPermission('menu.navigation.manage') };
const seo = { view: checkPermission('menu.seo.view'), manage: checkPermission('menu.seo.manage') };
const appearance = { view: checkPermission('menu.appearance.view'), manage: checkPermission('menu.appearance.manage') };

export const menusRoutes = new Hono()
	.get('/', auth, navigation.view, menusController.index)
	.get('/references', auth, navigation.view, menuReferenceQuery, menusController.references)
	.get('/:id', auth, navigation.view, pageIdParam, menusController.show)
	.post('/', auth, navigation.manage, createMenuGroupRequest, menusController.create)
	.put('/:id', auth, navigation.manage, pageIdParam, updateMenuGroupRequest, menusController.update)
	.put('/:id/items', auth, navigation.manage, pageIdParam, saveMenuItemsRequest, menusController.saveItems)
	.post('/:id/translations', auth, navigation.manage, pageIdParam, translateMenuGroupRequest, menusController.translate)
	.delete('/:id', auth, navigation.manage, pageIdParam, menusController.delete);

export const seoRoutes = new Hono()
	.get('/', auth, seo.view, seoController.index)
	.get('/targets', auth, seo.view, menuReferenceQuery, menusController.references)
	.put('/', auth, seo.manage, saveSeoRequest, seoController.save)
	.delete('/:id', auth, seo.manage, pageIdParam, seoController.delete);

export const siteRoutes = new Hono()
	.get('/public', siteQuery, siteController.publicChrome)
	.get('/public/sitemap', siteController.sitemap)
	.get('/dashboard', auth, dashboardController.summary)
	.get('/theme', auth, appearance.view, siteController.theme)
	.put('/theme', auth, appearance.manage, themeRequest, siteController.saveTheme)
	.get('/information', auth, appearance.view, siteController.information)
	.put('/information', auth, appearance.manage, informationRequest, siteController.saveInformation);

export const pagesRoutes = new Hono()
	.get('/public/home', publicPageQuery, pagesController.publicHome)
	.get('/public/slug/:slug', publicPageQuery, pagesController.publicShow)
	.get('/public/catalog-sitemap', pagesController.catalogSitemap)
	.get('/public/catalog/:source/:id', pagesController.publicCatalogItem)
	.post('/blocks', auth, page.view, blockDataRequest, pagesController.blocks)
	.get('/', auth, page.view, pagesController.index)
	.get('/catalog-sources', auth, page.view, pagesController.catalogSources)
	.get('/packages', auth, page.manage, sitePackagesQuery, sitePackagesController.index)
	.post('/packages/apply', auth, page.manage, navigation.manage, form.manage, applySitePackageRequest, sitePackagesController.apply)
	.get('/:id', auth, page.view, pageIdParam, pagesController.show)
	.post('/', auth, page.manage, createPageRequest, pagesController.create)
	.put('/:id', auth, page.manage, pageIdParam, updatePageRequest, pagesController.update)
	.put('/:id/document', auth, page.manage, pageIdParam, savePageDocumentRequest, pagesController.saveDocument)
	.post('/:id/translations', auth, page.manage, pageIdParam, translationRequest, pagesController.translate)
	.post('/:id/menu', auth, page.manage, navigation.manage, pageIdParam, sitePackagesController.addToMenu)
	.post('/:id/publish', auth, page.manage, pageIdParam, pagesController.publish)
	.post('/:id/unpublish', auth, page.manage, pageIdParam, pagesController.unpublish)
	.delete('/:id', auth, page.manage, pageIdParam, pagesController.delete);

export const postsRoutes = new Hono()
	.get('/public', publicListQuery, postsController.publicList)
	.get('/public/slug/:slug', publicPageQuery, postsController.publicShow)
	.get('/', auth, post.view, postsController.index)
	.get('/:id', auth, post.view, pageIdParam, postsController.show)
	.post('/', auth, post.manage, createPostRequest, postsController.create)
	.put('/:id', auth, post.manage, pageIdParam, updatePostRequest, postsController.update)
	.put('/:id/document', auth, post.manage, pageIdParam, savePageDocumentRequest, postsController.saveDocument)
	.post('/:id/translations', auth, post.manage, pageIdParam, translationRequest, postsController.translate)
	.post('/:id/publish', auth, post.manage, pageIdParam, postsController.publish)
	.post('/:id/unpublish', auth, post.manage, pageIdParam, postsController.unpublish)
	.delete('/:id', auth, post.manage, pageIdParam, postsController.delete);

export const categoriesRoutes = new Hono()
	.get('/', auth, post.view, categoriesController.index)
	.post('/', auth, post.manage, createCategoryRequest, categoriesController.create)
	.put('/:id', auth, post.manage, pageIdParam, updateCategoryRequest, categoriesController.update)
	.delete('/:id', auth, post.manage, pageIdParam, categoriesController.delete);

export const albumsRoutes = new Hono()
	.get('/public', publicListQuery, albumsController.publicList)
	.get('/public/slug/:slug', publicPageQuery, albumsController.publicShow)
	.get('/', auth, album.view, albumsController.index)
	.get('/:id', auth, album.view, pageIdParam, albumsController.show)
	.post('/', auth, album.manage, createCollectionRequest, albumsController.create)
	.put('/:id', auth, album.manage, pageIdParam, updateCollectionRequest, albumsController.update)
	.delete('/:id', auth, album.manage, pageIdParam, albumsController.delete);

export const downloadsRoutes = new Hono()
	.get('/public', publicListQuery, downloadsController.publicList)
	.get('/public/slug/:slug', publicPageQuery, downloadsController.publicShow)
	.get('/', auth, download.view, downloadsController.index)
	.get('/:id', auth, download.view, pageIdParam, downloadsController.show)
	.post('/', auth, download.manage, createCollectionRequest, downloadsController.create)
	.put('/:id', auth, download.manage, pageIdParam, updateCollectionRequest, downloadsController.update)
	.delete('/:id', auth, download.manage, pageIdParam, downloadsController.delete);

export const mediaRoutes = new Hono()
	.get('/', auth, media.view, mediaController.index)
	.get('/folders', auth, media.view, mediaController.folders)
	.get('/:id/usage', auth, media.view, pageIdParam, mediaController.usage)
	.post('/folders', auth, media.manage, folderRequest, mediaController.createFolder)
	.put('/folders/:id', auth, media.manage, pageIdParam, folderRequest, mediaController.renameFolder)
	.delete('/folders/:id', auth, media.manage, pageIdParam, mediaController.deleteFolder)
	.post('/', auth, media.manage, createAssetRequest, mediaController.create)
	.put('/:id', auth, media.manage, pageIdParam, updateAssetRequest, mediaController.update)
	.delete('/:id', auth, media.manage, pageIdParam, deleteAssetQuery, mediaController.delete);
