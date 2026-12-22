import { ApiError } from '@/libs/api';
import type { TUploadResult } from '@/contracts/media';
import type { ApiSuccessResponse } from '@/types/api-response';

// ── Types ─────────────────────────────────────────────────────────────────────

export type TUploadKind = 'image' | 'video' | 'document';

interface UploadParams {
	file: File;
	/** Where it comes from: one of the folders the server allows */
	folder: string;
	/** For the Media screen: the library folder the file goes to */
	library_folder_id?: string | null;
}

const FAILURE: Record<TUploadKind, string> = {
	image: 'Failed to upload image',
	video: 'Failed to upload video',
	document: 'Failed to upload document',
};

/** The kind of upload that takes this file, by its type */
export const uploadKindOf = (file: File): TUploadKind => {
	const family = file.type.split('/')[0];

	return family === 'image' || family === 'video' ? family : 'document';
};

/**
 * POST /api/v1/uploads/{image|video|document}
 * Stores the file and records it in the media library. The answer holds its address and its library record;
 * `reused` says the same content was already there, so no second copy was stored.
 */
export async function upload(kind: TUploadKind, params: UploadParams): Promise<ApiSuccessResponse<TUploadResult>> {
	const formData = new FormData();
	formData.append('file', params.file);
	formData.append('folder', params.folder);
	if (params.library_folder_id) formData.append('library_folder_id', params.library_folder_id);

	// Native fetch, since the RPC client does not suit FormData
	const res = await fetch(`/api/v1/uploads/${kind}`, {
		method: 'POST',
		body: formData,
		credentials: 'include', // Include authentication cookies
	});

	if (!res.ok) {
		const errorData = await res.json().catch(() => null);
		const message = errorData?.errors?.details?.file?.[0] || errorData?.message || FAILURE[kind];
		const code = errorData?.errors?.code || 'UPLOAD_ERROR';
		const type = errorData?.errors?.type || 'UploadError';
		const details = errorData?.errors?.details;
		throw new ApiError(message, res.status, code, type, details);
	}

	return res.json();
}

export const uploadImage = (params: UploadParams) => upload('image', params);
export const uploadVideo = (params: UploadParams) => upload('video', params);
export const uploadDocument = (params: UploadParams) => upload('document', params);

// Re-export ApiError for error handling
export { ApiError };
