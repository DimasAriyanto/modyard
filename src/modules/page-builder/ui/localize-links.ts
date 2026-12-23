import type { TPageDocument } from '@/modules/page-builder/contracts';

// Fields of the document that hold a link to somewhere else on the site or off it
const LINK_KEYS = new Set(['link', 'linkUrl', 'primaryUrl', 'secondaryUrl', 'moreUrl']);

/**
 * The document with its internal links pointing at the pages in the language it is shown in, so a
 * page in English does not lead its visitors back to the other one. Everything else is left alone.
 */
export function localizeLinks<T extends TPageDocument>(document: T, localize: (href: string) => string): T {
	const walk = (node: unknown, key?: string): unknown => {
		if (Array.isArray(node)) return node.map((item) => walk(item));
		if (typeof node === 'string') return key && LINK_KEYS.has(key) ? localize(node) : node;
		if (!node || typeof node !== 'object') return node;

		const record = node as Record<string, unknown>;
		const isButton = record.type === 'button';

		return Object.fromEntries(
			Object.entries(record).map(([name, value]) => [
				name,
				isButton && name === 'content' && value && typeof value === 'object'
					? { ...value, url: typeof (value as { url?: unknown }).url === 'string' ? localize((value as { url: string }).url) : '' }
					: walk(value, name),
			]),
		);
	};

	return walk(document) as T;
}
