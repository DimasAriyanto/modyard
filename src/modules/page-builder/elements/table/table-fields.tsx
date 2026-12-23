'use client';

import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { ChoiceField, type TChoice } from '@/modules/page-builder/ui/components/editor/choice-field';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import type { TFieldsProps } from '../ui-types';
import { patchOf } from '../patch';
import { cellText } from './cell';
import { TABLE_ACTIONS, TABLE_COLUMN_TYPES, TABLE_COLUMN_WIDTHS, TABLE_DEFAULT_PAGE_SIZE, TABLE_PAGE_SIZES, type TTableColumn } from './content';
import { addColumn, canAddColumn, canAddRow, columnCount, columnsOf, moveColumn, moveRow, removeColumn, squareRows, withColumnChange } from './edit';

const TYPE_CHOICES: TChoice[] = TABLE_COLUMN_TYPES.map((type) => [type, { text: 'Text', 'long-text': 'Long text', 'rich-text': 'Rich text', number: 'Row number', action: 'Action' }[type]]);
const WIDTH_CHOICES: TChoice[] = TABLE_COLUMN_WIDTHS.map((width) => [width, { auto: 'Auto', narrow: 'Narrow', wide: 'Wide' }[width]]);
const ACTION_CHOICES: TChoice[] = TABLE_ACTIONS.map((action) => [action, { copy: 'Copy the text', link: 'Open as a link' }[action]]);
const PAGE_SIZE_CHOICES: TChoice[] = TABLE_PAGE_SIZES.map((size) => [String(size), String(size)]);

type TRowDialog = { index: number | null; values: string[] };

/** One row's cells, a field for each column. `index` null is a new row */
function RowDialog({ target, columns, onSave, onClose }: { target: TRowDialog; columns: TTableColumn[]; onSave: (values: string[]) => void; onClose: () => void }) {
	const [values, setValues] = useState(target.values);
	const set = (index: number, value: string) => setValues((now) => now.map((cell, i) => (i === index ? value : cell)));

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{target.index === null ? 'Add a row' : `Row ${target.index + 1}`}</DialogTitle>
					<DialogDescription>One field for each column.</DialogDescription>
				</DialogHeader>
				<div className="grid gap-3">
					{columns.map((column, index) =>
						column.type === 'number' ? (
							<p key={index} className="text-muted-foreground text-xs">Column {index + 1} is numbered by itself.</p>
						) : column.type === 'rich-text' ? (
							<div key={index} className="grid gap-1.5">
								<Label>Column {index + 1}</Label>
								<RichTextEditor content={values[index]} onChange={(html) => set(index, html)} />
							</div>
						) : (
							<TextField
								key={index}
								label={`Column ${index + 1}`}
								rows={column.type === 'long-text' ? 4 : undefined}
								hint={column.type === 'action' ? (column.action === 'link' ? 'The address to open, such as https://example.com' : 'The text that is copied') : undefined}
								value={values[index]}
								onChange={(value) => set(index, value)}
							/>
						),
					)}
				</div>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
					<Button type="button" onClick={() => onSave(values)}>{target.index === null ? 'Add row' : 'Save'}</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export function TableFields({ element, onChange }: TFieldsProps<'table'>) {
	const patch = patchOf(onChange);
	const [dialog, setDialog] = useState<TRowDialog | null>(null);
	const { content } = element;
	const columns = columnsOf(content);
	const rows = squareRows(content);
	const view = content.view ?? {};
	const setView = (change: Partial<NonNullable<typeof content.view>>) => patch(element, { view: { ...view, ...change } });
	const setColumn = (index: number, change: Partial<TTableColumn>) => patch(element, { columns: columns.map((column, i) => (i === index ? withColumnChange(column, change) : column)) });
	const shape = { rows, columns };
	const nameOf = (index: number) => (content.header && rows[0]?.[index] ? cellText(rows[0][index], columns[index]) : `Column ${index + 1}`);
	// What stands for a row in the list: its first words
	const previewOf = (row: string[]) => row.map((value, index) => cellText(value, columns[index])).find((value) => value.trim()) ?? '(empty)';

	return (
		<>
			<TextField label="Caption" value={content.caption} onChange={(caption) => patch(element, { caption })} />
			<SwitchField label="First row is a heading" checked={content.header} onChange={(header) => patch(element, { header })} />

			<div className="grid gap-2">
				<p className="text-sm font-medium">Columns</p>
				{columns.map((column, index) => (
					<fieldset key={index} className="grid gap-2 rounded-md border p-2">
						<div className="flex items-center gap-1">
							<legend className="truncate text-sm font-medium">{nameOf(index)}</legend>
							<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => patch(element, moveColumn(shape, index, -1))} aria-label={`Move column ${index + 1} left`}>
								<ArrowLeft className="size-4" />
							</Button>
							<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === columns.length - 1} onClick={() => patch(element, moveColumn(shape, index, 1))} aria-label={`Move column ${index + 1} right`}>
								<ArrowRight className="size-4" />
							</Button>
							<Button variant="ghost" size="sm" className="text-destructive h-7 w-7 p-0" disabled={columns.length <= 1} onClick={() => patch(element, removeColumn(shape, index))} aria-label={`Remove column ${index + 1}`}>
								<Trash2 className="size-4" />
							</Button>
						</div>
						<ChoiceField label="Holds" value={column.type} options={TYPE_CHOICES} onChange={(type) => setColumn(index, { type: type as TTableColumn['type'] })} />
						<ChoiceField buttons label="Width" value={column.width ?? 'auto'} options={WIDTH_CHOICES} onChange={(width) => setColumn(index, { width: width as TTableColumn['width'] })} />
						{column.type === 'action' && (
							<>
								<ChoiceField buttons label="Does" value={column.action ?? 'link'} options={ACTION_CHOICES} onChange={(action) => setColumn(index, { action: action as TTableColumn['action'] })} />
								<TextField label="Button words" value={column.label ?? ''} onChange={(label) => setColumn(index, { label })} hint={column.action === 'copy' ? 'Copy' : 'Open'} />
							</>
						)}
					</fieldset>
				))}
				<Button variant="outline" size="sm" disabled={!canAddColumn(content)} onClick={() => patch(element, addColumn(shape))}>
					<Plus className="mr-1 size-4" />
					Add column
				</Button>
			</div>

			<div className="grid gap-2">
				<p className="text-sm font-medium">Rows</p>
				{rows.map((row, index) => (
					<div key={index} className="flex items-center gap-1 rounded-md border p-1.5">
						<span className="min-w-0 flex-1 truncate text-sm">
							<span className="text-muted-foreground mr-1">{content.header && index === 0 ? 'Heading' : index + 1}</span>
							{previewOf(row)}
						</span>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setDialog({ index, values: row })} aria-label={`Edit row ${index + 1}`}>
							<Pencil className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === 0} onClick={() => patch(element, { rows: moveRow(rows, index, -1) })} aria-label={`Move row ${index + 1} up`}>
							<ArrowUp className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === rows.length - 1} onClick={() => patch(element, { rows: moveRow(rows, index, 1) })} aria-label={`Move row ${index + 1} down`}>
							<ArrowDown className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="text-destructive h-7 w-7 p-0" onClick={() => patch(element, { rows: rows.filter((_, i) => i !== index) })} aria-label={`Remove row ${index + 1}`}>
							<Trash2 className="size-4" />
						</Button>
					</div>
				))}
				<Button variant="outline" size="sm" disabled={!canAddRow(content)} onClick={() => setDialog({ index: null, values: Array(columnCount(content)).fill('') })}>
					<Plus className="mr-1 size-4" />
					Add row
				</Button>
			</div>

			<div className="grid gap-3">
				<p className="text-sm font-medium">What visitors can do</p>
				<SwitchField label="Search the rows" checked={!!view.search} onChange={(search) => setView({ search })} />
				<SwitchField label="Sort by a column" checked={!!view.sortable} onChange={(sortable) => setView({ sortable })} />
				<SwitchField label="Show in pages" checked={!!view.pagination} onChange={(pagination) => setView({ pagination })} />
				{view.pagination && (
					<ChoiceField buttons label="Rows per page" value={String(view.pageSize ?? TABLE_DEFAULT_PAGE_SIZE)} options={PAGE_SIZE_CHOICES} onChange={(size) => setView({ pageSize: Number(size) as (typeof TABLE_PAGE_SIZES)[number] })} />
				)}
				{view.sortable && !content.header && <p className="text-muted-foreground text-xs">Sorting uses the heading row, so turn it on above.</p>}
			</div>

			{dialog && (
				<RowDialog
					target={dialog}
					columns={columns}
					onClose={() => setDialog(null)}
					onSave={(values) => {
						patch(element, { rows: dialog.index === null ? [...rows, values] : rows.map((row, i) => (i === dialog.index ? values : row)) });
						setDialog(null);
					}}
				/>
			)}
		</>
	);
}
