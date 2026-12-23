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

/** A file that nothing uses is only offered for cleanup after this long, so an upload still waiting to be saved with its form is not */
export const UNUSED_AFTER_DAYS = 7;
export const MAX_BULK_DELETE = 100;

export const deleteUnusedSchema = z.object({ ids: z.array(z.string().uuid()).min(1, 'Choose at least one file').max(MAX_BULK_DELETE) });
export type TDeleteUnusedRequest = z.infer<typeof deleteUnusedSchema>;
export type TDeleteUnusedResult = { deleted: number; skipped: number };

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
	/** The address to keep in documents: it carries the file's id, so it stays right if the file moves to another storage */
	address: string;
	asset: TMediaAsset;
	/** True when the same content was already in the library and no second copy was stored */
	reused: boolean;
};

const MEDIA_ADDRESS = /^\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;

/** A name that is safe in an address: lower case letters, digits and hyphens, with the extension of the stored file */
function addressName(name: string, path: string) {
	const extension = /\.(\w{1,8})$/.exec(path)?.[1]?.toLowerCase() ?? /\.(\w{1,8})$/.exec(name)?.[1]?.toLowerCase();
	const base = name
		.replace(/\.\w{1,8}$/, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60);

	return `${base || 'file'}${extension ? `.${extension}` : ''}`;
}

/**
 * The address a document keeps for a file of the library: it carries the id, so it stays right when the file moves to another
 * storage. The name after the id only makes the address readable and gives the download a name
 */
export const mediaAddress = (asset: Pick<TMediaAsset, 'id' | 'name' | 'path'>) => `/media/${asset.id}/${addressName(asset.name, asset.path)}`;

/** The id of the file an address points to, or nothing for any other address */
export const mediaIdOf = (address: string) => MEDIA_ADDRESS.exec(address)?.[1]?.toLowerCase();

/** Whether an address is a file of the library. Such an address is a redirect, which the image optimizer of Next.js does not follow */
export const isMediaAddress = (address: string) => mediaIdOf(address) !== undefined;
