import { Context } from 'hono';
import { z } from 'zod';
import { mediaService } from '@/server/services/media.service';
import { isAllowedUploadFolder, IMAGE_MIME_EXT, VIDEO_MIME_EXT, documentExtFromMime } from '@/server/utils/storage/upload-policy';
import { readFileHeader, matchesFileSignature } from '@/server/utils/storage/file-signature';
import { response } from '@/server/http/response';
import { ValidationError } from '@/server/errors';

// Client-declared Content-Type is easy to spoof; this cross-checks it against the
// file's actual leading bytes so an upload can't claim to be one format while
// containing another (e.g. a script served back with a trusted-looking extension).
async function assertFileSignature(file: File) {
	const header = await readFileHeader(file);
	if (!matchesFileSignature(header, file.type)) {
		throw new ValidationError('Validation failed', { file: ['File content does not match its declared type'] });
	}
}

const DEFAULT_MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50 MB
const DEFAULT_MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10 MB
const DEFAULT_DOCUMENT_MIME_TYPES = [
	'application/pdf',
	'application/msword',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	'application/vnd.ms-excel',
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	'application/vnd.ms-powerpoint',
	'application/vnd.openxmlformats-officedocument.presentationml.presentation',
	'text/plain',
	'text/csv',
];

// Overridable via env so limits can differ per environment without a code change
const MAX_IMAGE_SIZE = Number(process.env.UPLOAD_MAX_IMAGE_SIZE) || DEFAULT_MAX_IMAGE_SIZE;
const MAX_VIDEO_SIZE = Number(process.env.UPLOAD_MAX_VIDEO_SIZE) || DEFAULT_MAX_VIDEO_SIZE;
const MAX_DOCUMENT_SIZE = Number(process.env.UPLOAD_MAX_DOCUMENT_SIZE) || DEFAULT_MAX_DOCUMENT_SIZE;
const DOCUMENT_MIME_TYPES = process.env.UPLOAD_ALLOWED_DOCUMENT_TYPES
	? process.env.UPLOAD_ALLOWED_DOCUMENT_TYPES.split(',').map((t) => t.trim())
	: DEFAULT_DOCUMENT_MIME_TYPES;

function formatMB(bytes: number): string {
	return `${(bytes / (1024 * 1024)).toFixed(bytes % (1024 * 1024) === 0 ? 0 : 1)} MB`;
}

function validateFolder(formData: FormData) {
	const folder = (formData.get('folder') as string | null) ?? 'uploads';

	if (!isAllowedUploadFolder(folder)) {
		throw new ValidationError('Validation failed', { folder: ['Invalid upload folder'] });
	}

	return folder;
}

/** The library folder an upload from the Media screen goes to, if it says one */
function libraryFolder(formData: FormData) {
	const value = (formData.get('library_folder_id') as string | null) || null;
	if (value !== null && !z.string().uuid().safeParse(value).success) throw new ValidationError('Validation failed', { library_folder_id: ['Invalid folder'] });

	return value;
}

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;

export const uploadController = {
	/**
	 * POST /uploads/image
	 * Upload a single image file, returns URL via the configured storage driver
	 */
	async image(c: Context) {
		const formData = await c.req.formData();
		const file = formData.get('file');
		const folder = validateFolder(formData);

		if (!file || !(file instanceof File)) {
			throw new ValidationError('Validation failed', { file: ['File is required'] });
		}

		const ext = IMAGE_MIME_EXT[file.type];
		if (!ext) {
			throw new ValidationError('Validation failed', { file: ['Only PNG, JPEG, GIF, or WEBP images are allowed'] });
		}

		if (file.size > MAX_IMAGE_SIZE) {
			throw new ValidationError('Validation failed', { file: [`File size must be less than ${formatMB(MAX_IMAGE_SIZE)}`] });
		}

		await assertFileSignature(file);

		const result = await mediaService.storeUpload(file, { folder, ext, libraryFolderId: libraryFolder(formData), userId: userId(c) });

		return response.ok(c, result, result.reused ? 'This file is already in the library' : 'Upload successful');
	},

	/**
	 * POST /uploads/video
	 * Upload a single video file, returns URL via the configured storage driver
	 */
	async video(c: Context) {
		const formData = await c.req.formData();
		const file = formData.get('file');
		const folder = validateFolder(formData);

		if (!file || !(file instanceof File)) {
			throw new ValidationError('Validation failed', { file: ['File is required'] });
		}

		const ext = VIDEO_MIME_EXT[file.type];
		if (!ext) {
			throw new ValidationError('Validation failed', { file: ['Only MP4, WEBM, MOV, or OGG videos are allowed'] });
		}

		if (file.size > MAX_VIDEO_SIZE) {
			throw new ValidationError('Validation failed', { file: [`File size must be less than ${formatMB(MAX_VIDEO_SIZE)}`] });
		}

		await assertFileSignature(file);

		const result = await mediaService.storeUpload(file, { folder, ext, libraryFolderId: libraryFolder(formData), userId: userId(c) });

		return response.ok(c, result, result.reused ? 'This file is already in the library' : 'Upload successful');
	},

	/**
	 * POST /uploads/document
	 * Upload a single document file (PDF, Word, Excel, PowerPoint, plain text/CSV),
	 * returns URL via the configured storage driver
	 */
	async document(c: Context) {
		const formData = await c.req.formData();
		const file = formData.get('file');
		const folder = validateFolder(formData);

		if (!file || !(file instanceof File)) {
			throw new ValidationError('Validation failed', { file: ['File is required'] });
		}

		if (!DOCUMENT_MIME_TYPES.includes(file.type)) {
			throw new ValidationError('Validation failed', { file: ['Only PDF, Word, Excel, PowerPoint, text or CSV files are allowed'] });
		}

		if (file.size > MAX_DOCUMENT_SIZE) {
			throw new ValidationError('Validation failed', { file: [`File size must be less than ${formatMB(MAX_DOCUMENT_SIZE)}`] });
		}

		await assertFileSignature(file);

		const result = await mediaService.storeUpload(file, { folder, ext: documentExtFromMime(file.type), libraryFolderId: libraryFolder(formData), userId: userId(c) });

		return response.ok(c, result, result.reused ? 'This file is already in the library' : 'Upload successful');
	},
};
