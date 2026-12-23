/**
 * The words of a page that a visitor can read, as one plain text for the search. Server-safe: no React.
 *
 * Only fields that hold words are read (a list of names, below), so addresses, ids, colours and choices never
 * end up in it. A new element that keeps its words under another name needs the name added here.
 */
import { withoutIcons } from '@/components/inline-icon';
import type { TPageDocument } from './contracts';

/** Longest text kept for one page: far under what Postgres can index, and more than any page reads */
export const MAX_SEARCH_TEXT = 100_000;

const WORD_KEYS = new Set([
	'title', 'subtitle', 'heading', 'text', 'html', 'label', 'name', 'role', 'quote', 'author', 'caption', 'description', 'highlight',
	'badge', 'price', 'period', 'value', 'alt', 'imageAlt', 'buttonLabel', 'linkLabel', 'primaryLabel', 'secondaryLabel', 'moreLabel',
	// Lists of plain words
	'items', 'features', 'rows',
]);
// Settings and the look of a table hold choices, not words
const SKIPPED_KEYS = new Set(['settings', 'view']);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Formatted text as words: tags are gone, the few entities the editor writes are read */
function wordsOf(value: string): string {
	return withoutIcons(
		value
			.replace(/<[^>]*>/g, ' ')
			.replace(/&(#\d{1,6}|#x[0-9a-f]{1,5}|[a-z]{2,6});/gi, (match, name: string) => {
				if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? match;
				const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);

				return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
			}),
	);
}

function collect(value: unknown, key: string, found: string[]) {
	if (typeof value === 'string') {
		if (WORD_KEYS.has(key)) found.push(wordsOf(value));
	} else if (Array.isArray(value)) {
		for (const item of value) collect(item, key, found);
	} else if (value && typeof value === 'object') {
		for (const [name, inner] of Object.entries(value)) if (!SKIPPED_KEYS.has(name)) collect(inner, name, found);
	}
}

export function searchTextOf(page: { title: string; seo_description?: string | null; document: TPageDocument }): string {
	const found = [wordsOf(page.title), wordsOf(page.seo_description ?? '')];
	collect(page.document.sections, '', found);

	return found
		.join(' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, MAX_SEARCH_TEXT);
}

const MAX_TERMS = 6;
const MAX_TERM_LENGTH = 40;
export const MAX_QUERY_LENGTH = 100;

/** The words a visitor typed, as the letters and digits the search can match; anything else (quotes, operators) is dropped */
export function searchTerms(query: string): string[] {
	return (query.slice(0, MAX_QUERY_LENGTH).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, MAX_TERMS).map((term) => term.slice(0, MAX_TERM_LENGTH));
}

const SNIPPET_BEFORE = 60;
const SNIPPET_LENGTH = 170;

/** A piece of the text around the first word that matches, cut at word edges */
export function snippetOf(text: string, terms: string[]): string {
	const lower = text.toLowerCase();
	const found = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0);
	const at = found.length ? Math.min(...found) : 0;

	let start = Math.max(0, at - SNIPPET_BEFORE);
	if (start > 0) start = text.indexOf(' ', start) + 1 || start;
	let end = Math.min(text.length, start + SNIPPET_LENGTH);
	if (end < text.length) end = text.lastIndexOf(' ', end) > start ? text.lastIndexOf(' ', end) : end;

	return `${start > 0 ? '… ' : ''}${text.slice(start, end).trim()}${end < text.length ? ' …' : ''}`;
}
