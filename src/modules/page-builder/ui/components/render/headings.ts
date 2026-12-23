/** Addresses for the headings of a page, so the contents list can link to them */
import { sanitizeHtml } from '@/libs/sanitize-html';

export const anchorId = (elementId: string) => `h-${elementId}`;

/** The anchor of the n-th heading of a Text. The first keeps the address a Heading element had */
export const headingAnchor = (elementId: string, index: number) => (index === 0 ? anchorId(elementId) : `${anchorId(elementId)}-${index}`);

/** Gives the headings inside a Text an address, so the contents list can link to them. Expects HTML that is already sanitized */
export function withHeadingIds(html: string, elementId: string) {
	let index = 0;

	return html.replace(/<h([1-4])>/g, (_, level: string) => `<h${level} id="${headingAnchor(elementId, index++)}">`);
}

/** The headings of a Text from level `from` down, for the contents list. Same order and count as `withHeadingIds` */
export function textHeadings(html: string, elementId: string, from = 2) {
	const found: { anchor: string; level: number; label: string }[] = [];
	let index = 0;
	for (const [, level, inner] of sanitizeHtml(html).matchAll(/<h([1-4])>([\s\S]*?)<\/h\1>/g)) {
		const anchor = headingAnchor(elementId, index++);
		const label = inner.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
		if (Number(level) >= from && label) found.push({ anchor, level: Number(level), label });
	}

	return found;
}
