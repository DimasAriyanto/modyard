import { Table2 } from 'lucide-react';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';
import { safeLink } from './cells';
import type { TTableColumnType } from './content';

const WIDTH_CLASS = { auto: '', narrow: 'w-16', wide: 'w-1/2' } as const;

type TColumn = { type: TTableColumnType; width?: keyof typeof WIDTH_CLASS; action?: 'copy' | 'link'; label?: string };
const PLAIN_COLUMN: TColumn = { type: 'text' };

export const tableUi = defineUi('table', {
	icon: Table2,
	inline: true,
	body: ({ element, inline }) => {
		// On the canvas every row is shown, so a cell is found by the position it has in the content
		const all = element.content.rows.map((row, rowIndex) => ({ row, rowIndex }));
		const rows = inline ? all : all.filter(({ row }) => row.some((cell) => cell.trim()));
		if (!rows.length) return null;
		const head = element.content.header ? rows[0] : null;
		const columns: TColumn[] = element.content.columns ?? [];
		const columnAt = (index: number) => columns[index] ?? PLAIN_COLUMN;
		const widthOf = (index: number) => WIDTH_CLASS[columnAt(index).width ?? 'auto'];

		const headCell = (value: string, rowIndex: number, index: number) =>
			inline ? <InlineText as="span" single value={value} placeholder="Cell" active={inline.active} onCommit={(text) => inline.onText(`rows.${rowIndex}.${index}`, text)} /> : plain(value);

		// `number` is the place of the row among the data rows, so it follows the rows however they are listed
		const cell = (value: string, rowIndex: number, index: number, number: number) => {
			const column = columnAt(index);
			if (column.type === 'number') return number;
			if (column.type === 'rich-text') return value.replace(/<p[^>]*><\/p>/g, '') ? <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }} /> : null;
			if (column.type === 'action' && column.action === 'link') {
				const href = safeLink(value);
				return href ? <a href={href} className="underline underline-offset-2">{column.label || 'Open'}</a> : null;
			}
			if (inline) return <InlineText as="span" single={column.type !== 'long-text'} value={value} placeholder="Cell" active={inline.active} onCommit={(text) => inline.onText(`rows.${rowIndex}.${index}`, text)} />;

			return column.type === 'long-text' ? <span className="whitespace-pre-line">{plain(value)}</span> : plain(value);
		};

		const body = rows.slice(head ? 1 : 0);

		return (
			<div className="overflow-x-auto">
				<table className="w-full border-collapse text-left text-sm">
					{inline && (element.content.caption || inline.active) ? (
						<InlineText as="caption" single value={element.content.caption} placeholder="Add a caption" active={inline.active} onCommit={(text) => inline.onText('caption', text)} className="mb-2 text-left opacity-70" />
					) : (
						!inline && element.content.caption && <caption className="mb-2 text-left opacity-70">{plain(element.content.caption)}</caption>
					)}
					{head && (
						<thead>
							<tr>
								{head.row.map((value, index) => (
									<th key={index} className={`border border-current/15 bg-current/5 px-3 py-2 font-semibold ${widthOf(index)}`}>{headCell(value, head.rowIndex, index)}</th>
								))}
							</tr>
						</thead>
					)}
					<tbody>
						{body.map(({ row, rowIndex }, position) => (
							<tr key={rowIndex}>
								{row.map((value, index) => (
									<td key={index} className={`border border-current/15 px-3 py-2 ${widthOf(index)}`}>{cell(value, rowIndex, index, position + 1)}</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField
					label="Rows"
					rows={8}
					hint="One row per line, cells separated by |"
					value={element.content.rows.map((row) => row.join('|')).join('\n')}
					onChange={(value) => patch(element, { rows: value.split('\n').map((line) => line.split('|')) })}
				/>
				<SwitchField label="First row is a heading" checked={element.content.header} onChange={(header) => patch(element, { header })} />
				<TextField label="Caption" value={element.content.caption} onChange={(caption) => patch(element, { caption })} />
			</>
		);
	},
});
