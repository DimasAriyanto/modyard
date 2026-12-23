import fs from 'fs/promises';
import path from 'path';
import { StorageProvider, UploadResult } from './storage.interface';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

export class LocalStorageProvider implements StorageProvider {
	async upload(file: File, folder: string, ext: string): Promise<UploadResult> {
		const dir = path.join(UPLOAD_DIR, folder);
		await fs.mkdir(dir, { recursive: true });

		const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
		const filePath = path.join(dir, filename);

		const buffer = Buffer.from(await file.arrayBuffer());
		await fs.writeFile(filePath, buffer);

		const storagePath = `${folder}/${filename}`;

		return {
			url: `/uploads/${storagePath}`,
			path: storagePath,
			filename,
			size: file.size,
			mimeType: file.type,
		};
	}

	async delete(storagePath: string): Promise<void> {
		const filePath = path.join(UPLOAD_DIR, storagePath);
		await fs.unlink(filePath);
	}

	async list(folder: string): Promise<string[]> {
		const entries = await fs.readdir(path.join(UPLOAD_DIR, folder), { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
			// A folder nothing was ever uploaded to does not exist yet
			if (error.code === 'ENOENT') return [];
			throw error;
		});

		return entries.filter((entry) => entry.isFile()).map((entry) => `${folder}/${entry.name}`);
	}

	getUrl(storagePath: string): string {
		return `/uploads/${storagePath}`;
	}
}
