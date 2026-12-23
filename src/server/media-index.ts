import path from 'node:path';
import { and, eq, isNull } from 'drizzle-orm';
import { mediaAddress, mediaIdOf } from '@/contracts/media';
import { db } from '@/server/databases/client';
import { MediaAssetsTable, MediaFoldersTable, UsersTable } from '@/server/databases/schemas';
import { avatarUsage, APP_SETTING_ID, APP_SETTING_SOURCE, USER_SOURCE } from '@/server/media-sources';
import { replaceMediaUsage } from '@/server/media-usage';
import { settingRepository } from '@/server/repositories/setting.repository';
import { activeStorageDriver } from '@/server/utils/storage';
import { ALLOWED_UPLOAD_FOLDERS, libraryFolderName, type TUploadFolder } from '@/server/utils/storage/upload-policy';

const STORED_FILE = new RegExp(`/(${ALLOWED_UPLOAD_FOLDERS.join('|')})/([\\w-]+\\.(\\w+))$`);

const MIME_BY_EXTENSION: Record<string, string> = {
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	mp4: 'video/mp4',
	webm: 'video/webm',
	pdf: 'application/pdf',
};

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Brings a file that was stored before the library knew about it into the library, and answers the address a record should
 * keep for it. A file the library already has is only looked up. An address that is not one of this app's own uploads (a
 * picture from another site, say) is left alone and answers nothing. The size is not known, so it is recorded as 0.
 */
export async function adoptStoredFile(url: string | null | undefined, executor: TExecutor = db): Promise<string | null> {
	if (!url) return null;
	if (mediaIdOf(url)) return url;

	const [known] = await executor.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.url, url)).limit(1);
	if (known) return mediaAddress(known);

	const match = STORED_FILE.exec(url);
	if (!match) return null;

	const folder = match[1] as TUploadFolder;
	const [fileName, extension] = [match[2], match[3]];
	const folderName = libraryFolderName(folder);
	const [existing] = await executor.select().from(MediaFoldersTable).where(and(eq(MediaFoldersTable.name, folderName), isNull(MediaFoldersTable.parent_id))).limit(1);
	const libraryFolder = existing ?? (await executor.insert(MediaFoldersTable).values({ name: folderName }).returning())[0];

	const [created] = await executor
		.insert(MediaAssetsTable)
		.values({
			folder_id: libraryFolder.id,
			name: path.basename(fileName),
			url,
			path: `${folder}/${fileName}`,
			driver: activeStorageDriver(),
			mime_type: MIME_BY_EXTENSION[extension.toLowerCase()] ?? 'application/octet-stream',
			size: 0,
		})
		.returning();

	return mediaAddress(created);
}

/** The pictures of the core screens that were saved before the library kept track: user photos, the logo and the sharing image */
export async function indexCoreMedia() {
	let adopted = 0;
	const users = await db.select({ id: UsersTable.id, avatar_url: UsersTable.avatar_url }).from(UsersTable);
	for (const user of users) {
		if (!user.avatar_url) continue;
		if (await adoptStoredFile(user.avatar_url)) adopted += 1;
		await replaceMediaUsage({ type: USER_SOURCE, id: user.id }, avatarUsage(user.avatar_url));
	}

	const pictures: { url: string; field: string }[] = [];
	for (const field of ['logo_url', 'og_image_url']) {
		const row = await settingRepository.findByKey(field);
		if (typeof row?.value !== 'string' || !row.value) continue;
		if (await adoptStoredFile(row.value)) adopted += 1;
		pictures.push({ url: row.value, field });
	}
	await replaceMediaUsage({ type: APP_SETTING_SOURCE, id: APP_SETTING_ID }, pictures);

	return { users: users.filter((user) => user.avatar_url).length, settings: pictures.length, adopted };
}
