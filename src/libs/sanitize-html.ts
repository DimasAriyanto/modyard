import sanitizeHtml_ from 'sanitize-html';
import { INLINE_ICON_NAME } from '@/components/inline-icon';

/**
 * Tags/attributes the Tiptap editor (see package.json @tiptap/extension-*) can produce.
 * Anything else — scripts, event handlers, iframes, forms, etc. — is stripped.
 *
 * Uses `sanitize-html` instead of `isomorphic-dompurify` because the latter
 * pulls in `jsdom` which has an ESM-only transitive dependency
 * (`@exodus/bytes/encoding-lite.js`) that crashes Vercel's CJS runtime with
 * ERR_REQUIRE_ESM. `sanitize-html` is pure CJS and ships no DOM emulator.
 */
const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'img', 'span'];
const ALLOWED_ATTRIBUTES: Record<string, string[]> = {
	a: ['href', 'title', 'target', 'rel'],
	img: ['src', 'alt', 'title'],
	// Only the icon of a text is a span, and it says which one in `data-icon`
	span: ['data-icon'],
	'*': ['style'],
};

/**
 * Sanitize admin-authored rich-text HTML before it's rendered via
 * `dangerouslySetInnerHTML`. Without this, a compromised editor/admin account could
 * store a `<script>`/`onerror=` payload that runs in every visitor's browser (stored XSS).
 */
export function sanitizeHtml(html: string): string {
	return sanitizeHtml_(html, {
		allowedTags: ALLOWED_TAGS,
		allowedAttributes: ALLOWED_ATTRIBUTES,
		transformTags: {
			// A span with anything but a valid icon name is not an icon: it is renamed to a tag that is not allowed, so it is unwrapped and its words stay
			span: (tagName, attribs) => {
				const icon = attribs['data-icon'] ?? '';
				const attributes: Record<string, string> = INLINE_ICON_NAME.test(icon) ? { 'data-icon': icon } : {};

				return { tagName: icon && INLINE_ICON_NAME.test(icon) ? tagName : 'unwrapped', attribs: attributes };
			},
		},
	});
}
