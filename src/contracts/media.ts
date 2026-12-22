import { z } from 'zod';
import { sourceUrl } from './common';

const optionalId = z.string().uuid().nullable().optional();

export const folderSchema = z.object({ name: z.string().trim().min(1, 'Name is required').max(120), parent_id: optionalId });
export type TFolderRequest = z.infer<typeof folderSchema>;

export const createAssetSchema = z.object({
	folder_id: optionalId,
	name: z.string().trim().min(1).max(255),
	url: sourceUrl.refine((value) => value !== '', 'A file is required'),
	// Only files uploaded for the library, so deleting an asset cannot remove anything else
	path: z.string().regex(/^media\/[\w-]+(\.\w+)?$/, 'Not a media library file'),
	mime_type: z.string().min(1).max(120),
	size: z.number().int().nonnegative(),
	alt_text: z.string().trim().max(255).nullable().optional(),
});
export type TCreateAssetRequest = z.infer<typeof createAssetSchema>;

export const updateAssetSchema = z
	.object({ name: z.string().trim().min(1).max(255), alt_text: z.string().trim().max(255).nullable(), folder_id: z.string().uuid().nullable() })
	.partial();
export type TUpdateAssetRequest = z.infer<typeof updateAssetSchema>;

/** `force=true` deletes a file that something still uses */
export const deleteAssetQuerySchema = z.object({ force: z.enum(['true', 'false']).optional() });

export type TMediaFolder = { id: string; parent_id: string | null; name: string };
export type TMediaAsset = {
	id: string;
	folder_id: string | null;
	name: string;
	url: string;
	path: string;
	driver: string | null;
	hash: string | null;
	mime_type: string;
	size: number;
	alt_text: string | null;
	created_at: string;
};

/**
 * One record that uses a file of the library. What it is and where it sits is worded by whoever owns it, so the library
 * can list pages, products or anything else without knowing about them
 */
export type TMediaUsage = {
	id: string;
	/** What kind of record it is, such as "Page" or "Post" */
	kind: string;
	title: string;
	/** The screen where the record can be changed */
	href: string;
	/** Where in the record the file sits, in words */
	places: string[];
	/** Extra words next to the kind, such as the language */
	note?: string;
};

/** What an upload answers: where the file is, and its record in the library */
export type TUploadResult = {
	url: string;
	path: string;
	asset: TMediaAsset;
	/** True when the same content was already in the library and no second copy was stored */
	reused: boolean;
};
