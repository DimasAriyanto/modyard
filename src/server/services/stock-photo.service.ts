import { InternalError, RateLimitError, ValidationError } from '@/server/errors';
import { STOCK_PAGE_SIZE, type TStockPhoto, type TStockSearchQuery, type TStockSearchResult } from '@/contracts/stock-photo';

/**
 * The only host this service talks to. Nothing a person types ever becomes a host or a path of a request.
 */
const API = 'https://api.unsplash.com';
/** Unsplash asks for links back to its site to say where the visitor came from */
const REFERRAL = 'utm_source=modyard&utm_medium=referral';
const REQUEST_TIMEOUT_MS = 8000;

const CACHE_MINUTES = 5;
const CACHE_MAX_ENTRIES = 200;
/** A person typing and paging quickly stays well under this; a script does not. The free demo allowance is 50 requests an hour for the whole site */
const SEARCHES_PER_MINUTE = 20;

interface UnsplashPhoto {
	id: string;
	alt_description: string | null;
	description: string | null;
	width: number;
	height: number;
	urls: { regular: string; small: string };
	links: { html: string };
	user: { name: string; links: { html: string } };
}

const cache = new Map<string, { at: number; value: TStockSearchResult }>();
const recent = new Map<string, number[]>();

const accessKey = () => process.env.UNSPLASH_ACCESS_KEY?.trim() || '';

/** Adds the referral parameters to an Unsplash page address */
const withReferral = (address: string) => `${address}${address.includes('?') ? '&' : '?'}${REFERRAL}`;

const normalize = (photo: UnsplashPhoto): TStockPhoto => ({
	id: photo.id,
	description: photo.alt_description || photo.description || '',
	width: photo.width,
	height: photo.height,
	thumb: photo.urls.small,
	url: photo.urls.regular,
	author_name: photo.user.name,
	author_url: withReferral(photo.user.links.html),
	page_url: withReferral(photo.links.html),
});

async function ask(path: string): Promise<Response> {
	let response: Response;
	try {
		response = await fetch(`${API}${path}`, {
			headers: { Authorization: `Client-ID ${accessKey()}`, 'Accept-Version': 'v1' },
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		});
	} catch {
		throw new InternalError('The photo service did not answer. Try again in a moment.');
	}

	// Unsplash answers 403 with a rate limit message when the hour's allowance is used up
	if (response.status === 429 || (response.status === 403 && response.headers.get('X-Ratelimit-Remaining') === '0')) {
		throw new RateLimitError('The photo service has reached its limit for this hour. Try again later.');
	}
	if (!response.ok) throw new InternalError('The photo service could not be reached. Try again in a moment.');

	return response;
}

/** Each person gets a small allowance a minute, so one person cannot use up the hour's allowance of the whole site */
function throttle(userId: string) {
	const now = Date.now();
	const inWindow = (recent.get(userId) ?? []).filter((at) => now - at < 60_000);
	if (inWindow.length >= SEARCHES_PER_MINUTE) throw new RateLimitError('Too many searches. Wait a moment.');

	recent.set(userId, [...inWindow, now]);
}

export const stockPhotoService = {
	isConfigured: () => accessKey() !== '',

	async search(userId: string, { query, page }: TStockSearchQuery): Promise<TStockSearchResult> {
		if (!accessKey()) throw new ValidationError('Stock photos are not set up');

		const key = `${query.toLowerCase()}|${page}`;
		const now = Date.now();
		const hit = cache.get(key);
		// A repeated search costs nothing from the allowance, so it is not counted against the person either
		if (hit && now - hit.at < CACHE_MINUTES * 60_000) return hit.value;

		throttle(userId);

		const params = new URLSearchParams({ query, page: String(page), per_page: String(STOCK_PAGE_SIZE), content_filter: 'high' });
		const body = (await (await ask(`/search/photos?${params}`)).json()) as { total: number; total_pages: number; results: UnsplashPhoto[] };
		const value: TStockSearchResult = { photos: body.results.map(normalize), total: body.total, total_pages: body.total_pages };

		// The oldest entry goes first when the cache is full
		if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
		cache.set(key, { at: now, value });

		return value;
	},

	/** Unsplash counts a photo as used only when told so; it asks for this each time one is put on a page */
	async trackUse(userId: string, id: string): Promise<void> {
		if (!accessKey()) throw new ValidationError('Stock photos are not set up');

		throttle(userId);
		await ask(`/photos/${encodeURIComponent(id)}/download`);
	},

	/** For tests */
	reset() {
		cache.clear();
		recent.clear();
	},
};
