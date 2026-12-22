import { Table2 } from 'lucide-react';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const tableUi = defineUi('table', {
	icon: Table2,
	inline: true,
	body: ({ element, inline }) => {
		// On the canvas every row is shown, so a cell is found by the position it has in the content
		const all = element.content.rows.map((row, rowIndex) => ({ row, rowIndex }));
		const rows = inline ? all : all.filter(({ row }) => row.some((cell) => cell.trim()));
		if (!rows.length) return null;
		const head = element.content.header ? rows[0] : null;
		const cell = (value: string, rowIndex: number, index: number) =>
			inline ? <InlineText as="span" single value={value} placeholder="Cell" active={inline.active} onCommit={(text) => inline.onText(`rows.${rowIndex}.${index}`, text)} /> : plain(value);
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
									<th key={index} className="border border-current/15 bg-current/5 px-3 py-2 font-semibold">{cell(value, head.rowIndex, index)}</th>
								))}
							</tr>
						</thead>
					)}
					<tbody>
						{rows.slice(head ? 1 : 0).map(({ row, rowIndex }) => (
							<tr key={rowIndex}>
								{row.map((value, index) => (
									<td key={index} className="border border-current/15 px-3 py-2">{cell(value, rowIndex, index)}</td>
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
