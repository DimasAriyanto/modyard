import { z } from 'zod';
import { sourceUrl } from './common';

/** Longest search a person may send, and the most pages Unsplash lets through */
export const MAX_STOCK_QUERY_LENGTH = 100;
export const MAX_STOCK_PAGE = 50;
export const STOCK_PAGE_SIZE = 24;

export const stockSearchQuerySchema = z.object({
	query: z.string().trim().min(1, 'Type what to look for').max(MAX_STOCK_QUERY_LENGTH),
	page: z.coerce.number().int().min(1).max(MAX_STOCK_PAGE).default(1),
});
export type TStockSearchQuery = z.infer<typeof stockSearchQuerySchema>;

/** Unsplash photo ids are short words of letters, digits, `-` and `_` */
export const stockPhotoIdSchema = z.object({ id: z.string().regex(/^[\w-]{4,40}$/, 'Not a photo id') });

export interface TStockPhoto {
	id: string;
	description: string;
	width: number;
	height: number;
	/** Small picture for the grid */
	thumb: string;
	/** The picture to use on a page; keeps the tracking parameter Unsplash asks to keep */
	url: string;
	author_name: string;
	author_url: string;
	/** Page of the photo on Unsplash */
	page_url: string;
}

export interface TStockSearchResult {
	photos: TStockPhoto[];
	total: number;
	total_pages: number;
}

/** The credit shown with a picture that came from a stock service: who took it, and where to find them */
export const imageCreditSchema = z.object({ name: z.string().trim().min(1).max(120), url: sourceUrl.refine((value) => value !== '', 'A link is required') });
export type TImageCredit = z.infer<typeof imageCreditSchema>;

/** Unsplash asks that its name link back to it, with the same referral as the other links */
export const STOCK_SERVICE_NAME = 'Unsplash';
export const STOCK_SERVICE_URL = 'https://unsplash.com/?utm_source=modyard&utm_medium=referral';
