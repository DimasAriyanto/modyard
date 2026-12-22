import { z } from 'zod';

/**
 * Pagination request schema
 */
export const paginationSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	limit: z.coerce.number().int().min(1).max(100).default(10),
	search: z.string().optional(),
});

export type TPaginationRequest = z.infer<typeof paginationSchema>;

/**
 * Pagination response meta
 */
export const paginationMetaSchema = z.object({
	page: z.number(),
	limit: z.number(),
	total: z.number(),
	totalPages: z.number(),
});

export type TPaginationMeta = z.infer<typeof paginationMetaSchema>;

/**
 * ID param schema
 */
export const idParamSchema = z.object({
	id: z.string().uuid('Invalid ID format'),
});

export type TIdParam = z.infer<typeof idParamSchema>;

// Only addresses that cannot run script. `//host` is excluded so a "relative" address stays on this site
const SAFE_SOURCE = /^(https?:\/\/|\/(?!\/))/i;

/** The address of a picture, video or file: a path on this site or a web address, or empty */
export const sourceUrl = z
	.string()
	.trim()
	.max(2000)
	.refine((value) => value === '' || SAFE_SOURCE.test(value), 'Use an address starting with http(s):// or /');
