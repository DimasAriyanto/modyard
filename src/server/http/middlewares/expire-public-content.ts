import type { MiddlewareHandler } from 'hono';
import { expirePublicContent } from '@/libs/public-cache';

const READS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * What a signed-in user changes may show on the public site, which keeps its pages between visits. Visitors cannot
 * change any of it, so their requests, such as a form sent, leave the cache alone. `expire` is a parameter for tests
 */
export const expirePublicContentOnChange =
	(expire: () => void = expirePublicContent): MiddlewareHandler =>
	async (c, next) => {
		await next();

		const signedIn = (c as unknown as { get(key: 'user'): unknown }).get('user');
		if (signedIn && !READS.includes(c.req.method) && c.res.status < 400) expire();
	};
