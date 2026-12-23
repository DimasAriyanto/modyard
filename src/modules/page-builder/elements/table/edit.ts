import { PLAIN_COLUMN } from './cell';
import { TABLE_MAX_COLUMNS, TABLE_MAX_ROWS, type TTableColumn } from './content';

type TShape = { rows: string[][]; columns?: TTableColumn[] };

/** How many columns the table has: the widest row, or the columns that were described, and at least one */
export const columnCount = ({ rows, columns }: TShape) => Math.max(1, columns?.length ?? 0, ...rows.map((row) => row.length));

const swap = <T>(list: T[], from: number, to: number) => {
	const next = [...list];
	[next[from], next[to]] = [next[to], next[from]];

	return next;
};

/** The description of every column, with plain text for those that were never described */
export const columnsOf = (shape: TShape): TTableColumn[] => Array.from({ length: columnCount(shape) }, (_, index) => shape.columns?.[index] ?? PLAIN_COLUMN);

/** Every row as wide as the table, so a cell is always found where its column is */
export const squareRows = (shape: TShape): string[][] => {
	const count = columnCount(shape);

	return shape.rows.map((row) => Array.from({ length: count }, (_, index) => row[index] ?? ''));
};

export const canAddColumn = (shape: TShape) => columnCount(shape) < TABLE_MAX_COLUMNS;
export const canAddRow = (shape: TShape) => shape.rows.length < TABLE_MAX_ROWS;

export function addColumn(shape: TShape): TShape {
	return { rows: squareRows(shape).map((row) => [...row, '']), columns: [...columnsOf(shape), PLAIN_COLUMN] };
}

/** The last column cannot go: a table with no columns has nothing to show */
export function removeColumn(shape: TShape, index: number): TShape {
	if (columnCount(shape) <= 1) return shape;

	return { rows: squareRows(shape).map((row) => row.filter((_, i) => i !== index)), columns: columnsOf(shape).filter((_, i) => i !== index) };
}

export function moveColumn(shape: TShape, index: number, offset: -1 | 1): TShape {
	const target = index + offset;
	if (target < 0 || target >= columnCount(shape)) return shape;

	return { rows: squareRows(shape).map((row) => swap(row, index, target)), columns: swap(columnsOf(shape), index, target) };
}

export function moveRow(rows: string[][], index: number, offset: -1 | 1): string[][] {
	const target = index + offset;

	return target < 0 || target >= rows.length ? rows : swap(rows, index, target);
}

/** A column with one setting changed. An action column keeps its action and label only while it is one, and a width of "auto" is not stored */
export function withColumnChange(column: TTableColumn, change: Partial<TTableColumn>): TTableColumn {
	const next = { ...column, ...change };
	if (next.type !== 'action') {
		delete next.action;
		delete next.label;
	} else {
		next.action ??= 'link';
	}
	if (next.width === 'auto') delete next.width;

	return next;
}
