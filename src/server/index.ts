import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { contextStorage } from 'hono/context-storage';
import { csrf } from 'hono/csrf';
import { bodyLimit } from 'hono/body-limit';
import { handle } from 'hono/vercel';
import { errorHandler } from '@/server/errors';
import { apiRoutes } from '@/server/http/routes';
import { env } from '@/server/env';
import { expirePublicContentOnChange } from '@/server/http/middlewares/expire-public-content';

// No route accepts a larger body than a video upload — sized off the same env var
// the upload controller uses, plus headroom for multipart boundary/field overhead.
// Without this, an unbounded request body (e.g. a giant JSON array) gets fully
// buffered in memory before any route-level validation ever sees it.
const MAX_BODY_SIZE = (Number(process.env.UPLOAD_MAX_VIDEO_SIZE) || 50 * 1024 * 1024) + 5 * 1024 * 1024;
const enforceBodyLimit = bodyLimit({ maxSize: MAX_BODY_SIZE });
const enforceCsrf = csrf({ origin: env.NEXT_PUBLIC_APP_URL });

const app = new Hono()
	.basePath('/api')
	// Lets code deep in a request, such as the permission check, read which company it works in
	.use(contextStorage())
	.use(
		cors({
			origin: env.NEXT_PUBLIC_APP_URL,
			allowMethods: ['GET', 'POST', 'PUT', 'OPTION', 'DELETE'],
			credentials: true,
		}),
	)
	// Defense-in-depth alongside the SameSite=Strict auth cookies: rejects requests
	// whose Origin/Sec-Fetch-Site header doesn't match our own origin. The refresh
	// endpoint has no request body and is authorized by its signed refresh cookie;
	// skip CSRF checks there so server-side refresh requests without browser headers work.
	.use(async (c, next) => {
		if (c.req.method === 'POST' && c.req.path === '/api/v1/auths/refresh') {
			return next();
		}
		return enforceCsrf(c, next);
	})
	// When a request has a body stream but no Content-Length, bodyLimit buffers it and
	// calls `new Request(c.req.raw, ...)`. Next's App Router passes a wrapped Request that
	// the native constructor can't read ("Failed to parse URL from [object Request]"),
	// so swap in a native Request first.
	.use(async (c, next) => {
		const { url, method, headers, body } = c.req.raw;
		if (body) {
			c.req.raw = new Request(url, { method, headers, body, duplex: 'half' } as RequestInit);
		}
		return enforceBodyLimit(c, next);
	})
	.use(expirePublicContentOnChange())
	.onError(errorHandler);

// Main Routes v1.0
const appRouter = app
	.basePath('/v1')
	.route('/', apiRoutes);

// The handler Next.js uses to answer API requests
export const httpHandler = handle(app);

/**
 * (Optional)
 * Exporting our API here for easy deployment
 *
 * Run `npm run deploy` for one-click API deployment to Cloudflare's edge network
 */
export default app;

// export type definition of API
export type AppType = typeof appRouter;
