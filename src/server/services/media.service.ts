import { ConflictError, NotFoundError } from '@/server/errors';
import { activeStorageDriver, getStorage, isStorageConfigured, isStorageDriver } from '@/server/utils/storage';
import { blankToNull } from '@/libs/string';
import type { TCreateAssetRequest, TFolderRequest, TUpdateAssetRequest } from '@/contracts/media';
import { mediaUsageOf } from '@/server/media-usage';
import { mediaRepository } from '@/server/repositories/media.repository';

async function findFolder(id: string) {
	const folder = await mediaRepository.findFolder(id);
	if (!folder) throw new NotFoundError('Folder');

	return folder;
}

async function findAsset(id: string) {
	const asset = await mediaRepository.findAsset(id);
	if (!asset) throw new NotFoundError('File');

	return asset;
}

export const mediaService = {
	folders: () => mediaRepository.folders(),

	async createFolder(data: TFolderRequest & { created_by?: string }) {
		if (data.parent_id) await findFolder(data.parent_id);

		return mediaRepository.createFolder({ ...data, updated_by: data.created_by });
	},

	async renameFolder(id: string, name: string) {
		await findFolder(id);

		return mediaRepository.renameFolder(id, name);
	},

	async removeFolder(id: string) {
		await findFolder(id);
		if (!(await mediaRepository.folderIsEmpty(id))) throw new ConflictError('Empty the folder before deleting it');
		await mediaRepository.deleteFolder(id);
	},

	assets: mediaRepository.assets,

	/** The pages and posts that use a file */
	async assetUsage(id: string) {
		await findAsset(id);

		return mediaUsageOf(id);
	},

	async createAsset(data: TCreateAssetRequest & { created_by?: string }) {
		if (data.folder_id) await findFolder(data.folder_id);

		return mediaRepository.createAsset({ ...data, driver: activeStorageDriver(), alt_text: blankToNull(data.alt_text), updated_by: data.created_by });
	},

	async updateAsset(id: string, data: TUpdateAssetRequest) {
		await findAsset(id);
		if (data.folder_id) await findFolder(data.folder_id);

		return mediaRepository.updateAsset(id, { ...data, alt_text: data.alt_text === undefined ? undefined : blankToNull(data.alt_text) });
	},

	/** A file that something still uses is kept unless `force` says to remove it anyway: those places would show a broken picture */
	async removeAsset(id: string, { force = false }: { force?: boolean } = {}) {
		const asset = await findAsset(id);
		if (!force) {
			const users = await mediaUsageOf(id);
			if (users.length) {
				const names = users.slice(0, 3).map((record) => `"${record.title}"`).join(', ');
				throw new ConflictError(`This file is used in ${users.length} ${users.length === 1 ? 'place' : 'places'} (${names}${users.length > 3 ? ', …' : ''}). Take it out there first, or delete it anyway`);
			}
		}

		// The file is deleted where it is kept, which may not be where new uploads go
		const driver = asset.driver && isStorageDriver(asset.driver) ? asset.driver : activeStorageDriver();
		if (!isStorageConfigured(driver)) throw new ConflictError(`This file is kept in ${driver} storage, which is not set up here. Set it up again before deleting the file`);

		try {
			await getStorage(driver).delete(asset.path);
		} catch {
			// The file may be gone already; the record should still go
		}
		await mediaRepository.deleteAsset(id);
	},
};
