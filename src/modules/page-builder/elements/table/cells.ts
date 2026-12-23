import { sanitizeHtml } from '@/libs/sanitize-html';
import { linkUrl } from '../define';
import type { TTableColumnType } from './content';

type TColumn = { type: TTableColumnType };

/** The address of a link cell when it is one that cannot run script; otherwise nothing */
export function safeLink(value: string): string | null {
	const address = value.trim();

	return address && linkUrl.safeParse(address).success ? address : null;
}

/**
 * A cell as it is saved. Rich text keeps only what the editor can make, and a link cell keeps only an address that is safe,
 * so a stored table never holds script whichever way it was sent
 */
export function cleanCell(value: string, column?: TColumn & { action?: string }): string {
	if (column?.type === 'rich-text') return sanitizeHtml(value);
	if (column?.type === 'action' && column.action === 'link') return value.trim() === '' ? '' : (safeLink(value) ?? '');

	return value;
}

type TTableContent = { rows: string[][]; header: boolean; columns?: (TColumn & { action?: string })[] };

/** Every cell of a table through `cleanCell`, by the column it sits in. The heading row is only words, whatever its column holds */
export function cleanTable<T extends TTableContent>(content: T): T {
	if (!content.columns?.length) return content;

	return { ...content, rows: content.rows.map((row, rowIndex) => (content.header && rowIndex === 0 ? row : row.map((value, index) => cleanCell(value, content.columns![index])))) };
}
