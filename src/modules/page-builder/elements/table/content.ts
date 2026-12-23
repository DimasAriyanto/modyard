import { z } from 'zod';
import { defineContent, text } from '../define';

export const TABLE_MAX_COLUMNS = 12;
export const TABLE_MAX_ROWS = 100;
/** Long enough for a few paragraphs of rich text in one cell */
export const TABLE_MAX_CELL = 2000;
export const TABLE_PAGE_SIZES = [5, 10, 25, 50] as const;
export const TABLE_DEFAULT_PAGE_SIZE = 10;

export const TABLE_COLUMN_TYPES = ['text', 'long-text', 'rich-text', 'number', 'action'] as const;
export const TABLE_COLUMN_WIDTHS = ['auto', 'narrow', 'wide'] as const;
export const TABLE_ACTIONS = ['copy', 'link'] as const;

export type TTableColumnType = (typeof TABLE_COLUMN_TYPES)[number];

/** How a column reads its cells. A column the table does not describe is plain text, so older tables look as they did */
const tableColumn = z.object({
	type: z.enum(TABLE_COLUMN_TYPES),
	width: z.enum(TABLE_COLUMN_WIDTHS).optional(),
	/** For an action column: copy the cell's text, or open it as a link */
	action: z.enum(TABLE_ACTIONS).optional(),
	/** For an action column: the words on its button */
	label: text(40).optional(),
});

/** What a visitor can do with the rows. All of it is off until chosen */
const tableView = z.object({
	search: z.boolean().optional(),
	sortable: z.boolean().optional(),
	pagination: z.boolean().optional(),
	pageSize: z.union([z.literal(5), z.literal(10), z.literal(25), z.literal(50)]).optional(),
});

export type TTableColumn = z.infer<typeof tableColumn>;
export type TTableView = z.infer<typeof tableView>;

export const tableContent = defineContent({
	label: 'Table',
	shape: {
		rows: z.array(z.array(text(TABLE_MAX_CELL)).max(TABLE_MAX_COLUMNS)).max(TABLE_MAX_ROWS),
		header: z.boolean(),
		caption: text(300),
		columns: z.array(tableColumn).max(TABLE_MAX_COLUMNS).optional(),
		view: tableView.optional(),
	},
	defaults: { rows: [['Column 1', 'Column 2'], ['Value', 'Value']], header: true, caption: '' },
});
