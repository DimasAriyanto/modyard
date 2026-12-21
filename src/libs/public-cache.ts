/**
 * Keeps what the public site asks its own API for, so a page that many visitors read is not fetched and built again
 * for each of them. Everything shares one tag: any change made by a signed-in user expires all of it at once, which
 * is simple and cannot leave a stale menu or settings behind. The lifetime is only the safety net for changes made
 * by the clock, such as a post scheduled for later.
 */
import { revalidateTag, unstable_cache } from 'next/cache';

export const PUBLIC_CONTENT_TAG = 'public-content';
/** Seconds a cached answer is kept when nothing expires it */
export const PUBLIC_CONTENT_LIFETIME = 60;

/** Wraps a loader of public content. The arguments, such as the slug and the language, are part of the key */
export function cachePublic<TArgs extends unknown[], TResult>(name: string, load: (...args: TArgs) => Promise<TResult>) {
	return unstable_cache(load, [name], { tags: [PUBLIC_CONTENT_TAG], revalidate: PUBLIC_CONTENT_LIFETIME });
}

/** Drops all cached public content, so the next visit reads the new state. Does nothing outside a request, such as in a seed */
export function expirePublicContent() {
	try {
		revalidateTag(PUBLIC_CONTENT_TAG, { expire: 0 });
	} catch {
		// Not running inside the web server: there is no cache to expire
	}
}
