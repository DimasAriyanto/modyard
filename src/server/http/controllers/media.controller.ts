import { Context } from 'hono';
import { response, getPaginationParams } from '@/server/http/response';
import { createAssetSchema, deleteUnusedSchema, folderSchema, updateAssetSchema } from '@/contracts/media';
import { mediaService } from '@/server/services/media.service';
import { stockPhotoService } from '@/server/services/stock-photo.service';
import { stockPhotoIdSchema, stockSearchQuerySchema } from '@/contracts/stock-photo';

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;
const paramId = (c: Context) => c.req.param('id') as string;

// The validators in the routes have already rejected bad input; parsing again drops unknown keys
const body = async <T>(c: Context, schema: { parse: (value: unknown) => T }) => schema.parse(await c.req.json());

export const mediaController = {
	/** Whether a key for the stock photo service is set, so the screen knows to offer the search */
	async stockStatus(c: Context) {
		return response.ok(c, { enabled: stockPhotoService.isConfigured() });
	},

	async stockSearch(c: Context) {
		const query = stockSearchQuerySchema.parse(c.req.query());

		return response.ok(c, await stockPhotoService.search(userId(c), query));
	},

	async stockUse(c: Context) {
		const { id } = await body(c, stockPhotoIdSchema);
		await stockPhotoService.trackUse(userId(c), id);

		return response.ok(c, { id });
	},

	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);
		const { rows, total } = await mediaService.assets({
			page,
			limit,
			search,
			folder_id: c.req.query('folder_id') || undefined,
			images: c.req.query('images') === 'true',
			unused: c.req.query('unused') === 'true',
		});

		return response.paginated(c, rows, { page, limit, total, totalPages: Math.ceil(total / limit) }, 'OK');
	},

	/**
	 * GET /media/:id/file, reached as /media/<id>/<name>
	 * Sends the visitor to where the file is kept now. Nothing in the library is ever changed in place, so the answer
	 * may be remembered; it is kept for a day only because the file can move to another storage
	 */
	async file(c: Context) {
		const location = await mediaService.fileLocation(paramId(c));
		c.header('Cache-Control', 'public, max-age=86400');

		return c.redirect(location, 302);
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

	async deleteUnused(c: Context) {
		const result = await mediaService.removeUnused((await body(c, deleteUnusedSchema)).ids);

		return response.ok(c, result, result.deleted ? `${result.deleted} ${result.deleted === 1 ? 'file' : 'files'} deleted` : 'Nothing was deleted');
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
