import { cellText, PLAIN_COLUMN } from './cell';
import type { TTableColumn } from './content';

export type TSort = { index: number; descending: boolean };

const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * The rows as a visitor sees them: in the chosen order, those that match the search, and the part that is on the page.
 * `position` is the place of a row among the matching ones, which is what a number column shows
 */
export function arrangeRows(rows: string[][], columns: TTableColumn[], { query, sort, page, size }: { query: string; sort: TSort | null; page: number; size: number }) {
	const columnAt = (index: number) => columns[index] ?? PLAIN_COLUMN;
	const needle = query.trim().toLowerCase();
	const matches = (row: string[]) => !needle || row.some((value, index) => columnAt(index).type !== 'number' && cellText(value, columnAt(index)).toLowerCase().includes(needle));

	const ordered = sort
		? [...rows].sort((a, b) => {
				const column = columnAt(sort.index);
				const order = COLLATOR.compare(cellText(a[sort.index] ?? '', column), cellText(b[sort.index] ?? '', column));

				return sort.descending ? -order : order;
			})
		: rows;
	const matching = ordered.filter(matches);
	const pages = Math.max(Math.ceil(matching.length / size), 1);
	const current = Math.min(page, pages - 1);
	const position = new Map(matching.map((row, place) => [row, place]));
	const isShown = (row: string[]) => {
		const place = position.get(row);

		return place !== undefined && place >= current * size && place < (current + 1) * size;
	};

	return { ordered, matching, pages, current, position, isShown };
}
