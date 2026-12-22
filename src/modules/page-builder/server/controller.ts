import { Context } from 'hono';
import { response, getPaginationParams } from '@/server/http/response';
import { NotFoundError } from '@/server/errors';
import {
	blockDataSchema,
	CONTENT_STATUSES,
	createAssetSchema,
	createCategorySchema,
	createCollectionSchema,
	createPageSchema,
	createPostSchema,
	createTranslationSchema,
	folderSchema,
	savePageDocumentSchema,
	updateAssetSchema,
	updateCategorySchema,
	updateCollectionSchema,
	updatePageSchema,
	updatePostSchema,
	type TContentStatus,
} from '../contracts';
import { findCatalogSource, listCatalogSources } from '@/server/catalog';
import { isId, resolveBlocks } from './blocks';
import { albumService, categoryService, downloadService, mediaService } from './content-service';
import { listPublicPosts, pageService, postService } from './service';
import { sitePackageService } from './site-package-service';
import { menuService } from './site-service';
import { applySitePackageSchema } from '../site-contracts';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const paramId = (c: Context) => c.req.param('id') as string;
const status = (c: Context) => CONTENT_STATUSES.find((value) => value === c.req.query('status')) as TContentStatus | undefined;

// The validators in routes.ts have already rejected bad input; parsing again drops unknown keys,
// which would otherwise be stored inside the document
const body = async <T>(c: Context, schema: { parse: (value: unknown) => T }) => schema.parse(await c.req.json());

type TList<T> = { data: T[]; meta: { page: number; limit: number; total: number; pages: number } };

const paginated = <T>(c: Context, result: TList<T>) =>
	response.paginated(c, result.data, { page: result.meta.page, limit: result.meta.limit, total: result.meta.total, totalPages: result.meta.pages }, 'OK');

/** Pages and posts differ only in what a new or changed one may contain */
const entryController = <TCreate extends { title: string; locale: 'id' | 'en' }, TUpdate extends object>(
	service: typeof pageService,
	noun: string,
	createSchema: { parse: (value: unknown) => TCreate },
	updateSchema: { parse: (value: unknown) => TUpdate },
) => ({
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);

		return paginated(c, await service.getAll({ page, limit, search, status: status(c), category_id: c.req.query('category_id') || undefined }));
	},

	async show(c: Context) {
		return response.ok(c, await service.getById(paramId(c)));
	},

	async create(c: Context) {
		return response.created(c, await service.create({ ...(await body(c, createSchema)), created_by: userId(c) }), `${noun} created`);
	},

	async update(c: Context) {
		return response.ok(c, await service.update(paramId(c), { ...(await body(c, updateSchema)), updated_by: userId(c) }), `${noun} updated`);
	},

	async saveDocument(c: Context) {
		const data = await body(c, savePageDocumentSchema);

		return response.ok(c, await service.saveDocument(paramId(c), { ...data, updated_by: userId(c) }), `${noun} saved`);
	},

	async translate(c: Context) {
		const { locale } = await body(c, createTranslationSchema);

		return response.created(c, await service.createTranslation(paramId(c), locale, userId(c)), `${noun} version created`);
	},

	async publish(c: Context) {
		return response.ok(c, await service.publish(paramId(c), userId(c)), `${noun} published`);
	},

	async unpublish(c: Context) {
		return response.ok(c, await service.unpublish(paramId(c), userId(c)), `${noun} unpublished`);
	},

	async delete(c: Context) {
		await service.remove(paramId(c));

		return response.success(c, `${noun} deleted`);
	},
});

export const pagesController = {
	...entryController(pageService, 'Page', createPageSchema, updatePageSchema),

	/** What the catalog block can list, from whichever modules offer something */
	async catalogSources(c: Context) {
		const sources = await Promise.all(listCatalogSources().map(async ({ key, label, options }) => ({ key, label, items: await options() })));

		return response.ok(c, sources);
	},

	/** One listed item for its own page; anything not on offer is simply not found */
	async publicCatalogItem(c: Context) {
		const id = c.req.param('id') as string;
		const item = isId(id) ? await findCatalogSource(c.req.param('source') as string)?.find(id) : null;
		if (!item) throw new NotFoundError('Item');

		return response.ok(c, item);
	},

	/** The address of every item that has its own page, for the sitemap */
	async catalogSitemap(c: Context) {
		const lists = await Promise.all(listCatalogSources().map(async ({ key, listed }) => (await listed()).map((item) => ({ path: `/catalog/${key}/${item.id}`, updated_at: item.updated_at }))));

		return response.ok(c, lists.flat());
	},

	/** What the editor canvas shows inside blocks that list other content */
	async blocks(c: Context) {
		const { document, locale } = await body(c, blockDataSchema);

		return response.ok(c, await resolveBlocks(document, locale));
	},

	/** Answers `null` rather than 404: a site without a home page is a normal state */
	async publicHome(c: Context) {
		return response.ok(c, await pageService.getPublic({ home: true }, c.req.query('locale')));
	},

	async publicShow(c: Context) {
		const page = await pageService.getPublic({ slug: c.req.param('slug') as string }, c.req.query('locale'));
		if (!page) throw new NotFoundError('Page');

		return response.ok(c, page);
	},
};

export const postsController = {
	...entryController(postService, 'Post', createPostSchema, updatePostSchema),

	async publicList(c: Context) {
		return response.ok(
			c,
			await listPublicPosts({ locale: c.req.query('locale'), category: c.req.query('category'), page: Number(c.req.query('page')) || 1 }),
		);
	},

	async publicShow(c: Context) {
		const post = await postService.getPublicPost(c.req.param('slug') as string, c.req.query('locale'));
		if (!post) throw new NotFoundError('Post');

		return response.ok(c, post);
	},
};

export const categoriesController = {
	async index(c: Context) {
		return response.ok(c, await categoryService.getAll({ locale: c.req.query('locale'), search: c.req.query('search') }));
	},

	async create(c: Context) {
		return response.created(c, await categoryService.create({ ...(await body(c, createCategorySchema)), created_by: userId(c) }), 'Category created');
	},

	async update(c: Context) {
		return response.ok(c, await categoryService.update(paramId(c), { ...(await body(c, updateCategorySchema)), updated_by: userId(c) }), 'Category updated');
	},

	async delete(c: Context) {
		await categoryService.remove(paramId(c));

		return response.success(c, 'Category deleted');
	},
};

/** Gallery albums and download collections */
const collectionController = (service: typeof albumService, noun: string) => ({
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);

		return paginated(c, await service.getAll({ page, limit, search, status: status(c) }));
	},

	async show(c: Context) {
		return response.ok(c, await service.getById(paramId(c)));
	},

	async create(c: Context) {
		return response.created(c, await service.create({ ...(await body(c, createCollectionSchema)), created_by: userId(c) }), `${noun} created`);
	},

	async update(c: Context) {
		return response.ok(c, await service.update(paramId(c), { ...(await body(c, updateCollectionSchema)), updated_by: userId(c) }), `${noun} updated`);
	},

	async delete(c: Context) {
		await service.remove(paramId(c));

		return response.success(c, `${noun} deleted`);
	},

	async publicList(c: Context) {
		return response.ok(c, await service.getPublicList(c.req.query('locale')));
	},

	async publicShow(c: Context) {
		const found = await service.getPublic(c.req.param('slug') as string, c.req.query('locale'));
		if (!found) throw new NotFoundError(noun);

		return response.ok(c, found);
	},
});

export const albumsController = collectionController(albumService, 'Album');
export const downloadsController = collectionController(downloadService, 'Download collection');

export const mediaController = {
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);
		const { rows, total } = await mediaService.assets({
			page,
			limit,
			search,
			folder_id: c.req.query('folder_id') || undefined,
			images: c.req.query('images') === 'true',
		});

		return paginated(c, { data: rows, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
	},

	async usage(c: Context) {
		return response.ok(c, await mediaService.assetUsage(paramId(c)));
	},

	async create(c: Context) {
		return response.created(c, await mediaService.createAsset({ ...(await body(c, createAssetSchema)), created_by: userId(c) }), 'File added');
	},

	async update(c: Context) {
		return response.ok(c, await mediaService.updateAsset(paramId(c), await body(c, updateAssetSchema)), 'File updated');
	},

	async delete(c: Context) {
		await mediaService.removeAsset(paramId(c), { force: c.req.query('force') === 'true' });

		return response.success(c, 'File deleted');
	},

	async folders(c: Context) {
		return response.ok(c, await mediaService.folders());
	},

	async createFolder(c: Context) {
		return response.created(c, await mediaService.createFolder({ ...(await body(c, folderSchema)), created_by: userId(c) }), 'Folder created');
	},

	async renameFolder(c: Context) {
		return response.ok(c, await mediaService.renameFolder(paramId(c), (await body(c, folderSchema)).name), 'Folder renamed');
	},

	async deleteFolder(c: Context) {
		await mediaService.removeFolder(paramId(c));

		return response.success(c, 'Folder deleted');
	},
};

export const sitePackagesController = {
	/** Every package, and what it would do in the language of `?locale` */
	async index(c: Context) {
		return response.ok(c, await sitePackageService.list(c.req.query('locale') as string));
	},

	async apply(c: Context) {
		const { package: id, locale } = await body(c, applySitePackageSchema);

		return response.created(c, await sitePackageService.apply(id, locale, userId(c)), 'Site package applied');
	},

	/** Adds one page to the header menu of its language */
	async addToMenu(c: Context) {
		const page = await pageService.getById(paramId(c));

		return response.ok(c, await menuService.addPages(page.locale, [{ id: page.id, title: page.title }], userId(c)), 'Added to the menu');
	},
};
