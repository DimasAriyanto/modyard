import type { ReactNode } from 'react';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { safeLink } from './cells';
import type { TTableColumn } from './content';

/** A column the table does not describe is plain text, so older tables look as they did */
export const PLAIN_COLUMN: TTableColumn = { type: 'text' };

/**
 * What a cell shows, by the kind of column it is in. `number` is the place of the row in the list. No hooks, so it serves the
 * server, the canvas and the live table alike; the copy button is handed in because it needs script
 */
export function cellContent(value: string, column: TTableColumn, number: number, copyButton?: (value: string, label: string) => ReactNode): ReactNode {
	switch (column.type) {
		case 'number':
			return number;
		case 'rich-text':
			return value.replace(/<p[^>]*><\/p>/g, '') ? <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }} /> : null;
		case 'action': {
			if (column.action === 'link') {
				const href = safeLink(value);

				return href ? <a href={href} className="underline underline-offset-2">{column.label || 'Open'}</a> : null;
			}
			if (column.action === 'copy' && value.trim() && copyButton) return copyButton(value, column.label || 'Copy');

			return plain(value);
		}
		case 'long-text':
			return <span className="whitespace-pre-line">{plain(value)}</span>;
		default:
			return plain(value);
	}
}

/** The words of a cell with no markup, for searching and sorting */
export function cellText(value: string, column: TTableColumn): string {
	return column.type === 'rich-text' ? value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : value;
}
