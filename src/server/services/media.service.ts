import { createHash } from 'node:crypto';
import { ConflictError, NotFoundError } from '@/server/errors';
import { activeStorageDriver, getStorage, isStorageConfigured, isStorageDriver } from '@/server/utils/storage';
import { blankToNull } from '@/libs/string';
import { mediaAddress, type TCreateAssetRequest, type TDeleteUnusedResult, type TFolderRequest, type TUpdateAssetRequest, type TUploadResult } from '@/contracts/media';
import { mediaUsageOf } from '@/server/media-usage';
import { isUploadPath, LIBRARY_UPLOAD_FOLDER, libraryFolderName, type TUploadFolder } from '@/server/utils/storage/upload-policy';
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

	/** Where the file is kept now, for the address a document holds. The file itself is never changed, so the answer may be remembered */
	async fileLocation(id: string) {
		const asset = await findAsset(id);

		return asset.url;
	},

	/** The pages and posts that use a file */
	async assetUsage(id: string) {
		await findAsset(id);

		return mediaUsageOf(id);
	},

	async createAsset(data: TCreateAssetRequest & { created_by?: string }) {
		if (data.folder_id) await findFolder(data.folder_id);

		return mediaRepository.createAsset({ ...data, driver: activeStorageDriver(), alt_text: blankToNull(data.alt_text), updated_by: data.created_by });
	},

	/**
	 * Stores an uploaded file and records it in the library, whoever uploads it and for whatever. The same content is never
	 * stored twice: the file already in the library is answered instead. A file that does not come from the Media screen is
	 * put in a library folder named after where it came from, so it can be found there.
	 */
	async storeUpload(file: File, { folder, ext, libraryFolderId, userId }: { folder: TUploadFolder; ext: string; libraryFolderId?: string | null; userId?: string }): Promise<TUploadResult> {
		const hash = createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex');
		const existing = await mediaRepository.findAssetByHash(hash);
		if (existing && isStorageConfigured(existing.driver && isStorageDriver(existing.driver) ? existing.driver : activeStorageDriver())) {
			return { url: existing.url, path: existing.path, address: mediaAddress(existing), asset: existing, reused: true };
		}

		const result = await getStorage().upload(file, folder, ext);
		const asset = await mediaRepository.createAsset({
			folder_id: await this.uploadFolderId(folder, libraryFolderId),
			name: file.name.trim().slice(0, 255) || result.filename,
			url: result.url,
			path: result.path,
			driver: activeStorageDriver(),
			mime_type: file.type,
			size: file.size,
			hash,
			created_by: userId,
			updated_by: userId,
		});

		return { url: result.url, path: result.path, address: mediaAddress(asset), asset, reused: false };
	},

	/** The Media screen says where its file goes; any other upload goes to the folder of its origin, made when it is first needed */
	async uploadFolderId(folder: TUploadFolder, libraryFolderId?: string | null) {
		if (folder === LIBRARY_UPLOAD_FOLDER) {
			if (!libraryFolderId) return null;
			await findFolder(libraryFolderId);

			return libraryFolderId;
		}

		const name = libraryFolderName(folder);
		const existing = await mediaRepository.findRootFolder(name);

		return (existing ?? (await mediaRepository.createFolder({ name }))).id;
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

		// Only a path the app wrote is handed to the storage; the record goes either way
		if (isUploadPath(asset.path)) {
			try {
				await getStorage(driver).delete(asset.path);
			} catch {
				// The file may be gone already; the record should still go
			}
		}
		await mediaRepository.deleteAsset(id);
	},

	/**
	 * Deletes files chosen from the list of unused ones. Each is checked again here: a file that has been used or has been
	 * uploaded in the last days since the list was shown is skipped, never deleted. Nothing is forced.
	 */
	async removeUnused(ids: string[]): Promise<TDeleteUnusedResult> {
		let deleted = 0;
		const unique = [...new Set(ids)];
		const allowed = await mediaRepository.findUnusedIds(unique);

		for (const id of unique) {
			if (!allowed.has(id)) continue;

			try {
				await this.removeAsset(id);
				deleted += 1;
			} catch (error) {
				// A file kept in a storage that is not set up here stays; the others go on
				if (!(error instanceof ConflictError)) throw error;
			}
		}

		return { deleted, skipped: unique.length - deleted };
	},
};
