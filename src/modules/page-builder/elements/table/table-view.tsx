'use client';

import { useState } from 'react';
import { Check, ChevronDown, ChevronsUpDown, ChevronUp, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { arrangeRows, type TSort } from './arrange';
import { cellContent, PLAIN_COLUMN } from './cell';
import { TABLE_DEFAULT_PAGE_SIZE, type TTableColumn, type TTableView } from './content';

const COPIED_MS = 1500;
const WIDTH_CLASS = { auto: '', narrow: 'w-16', wide: 'w-1/2' } as const;

function CopyButton({ value, label }: { value: string; label: string }) {
	const [copied, setCopied] = useState(false);

	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			className="h-7 gap-1 px-2 text-xs"
			onClick={() => {
				void navigator.clipboard.writeText(value).then(() => {
					setCopied(true);
					setTimeout(() => setCopied(false), COPIED_MS);
				});
			}}
		>
			{copied ? <Check className="size-3" /> : <Copy className="size-3" />}
			{copied ? 'Copied' : label}
		</Button>
	);
}

const copyButton = (value: string, label: string) => <CopyButton value={value} label={label} />;

/**
 * A table a visitor can search, sort and page through, and whose action cells can copy. Every row is in the page as it is
 * sent, and rows that are not shown are only hidden, so search engines and visitors without script still read the whole table
 */
export function TableView({ caption, head, rows, columns, view }: { caption: string; head: string[] | null; rows: string[][]; columns: TTableColumn[]; view: TTableView }) {
	const [query, setQuery] = useState('');
	const [sort, setSort] = useState<TSort | null>(null);
	const [page, setPage] = useState(0);
	const columnAt = (index: number) => columns[index] ?? PLAIN_COLUMN;
	const widthOf = (index: number) => WIDTH_CLASS[columnAt(index).width ?? 'auto'];

	const size = view.pagination ? (view.pageSize ?? TABLE_DEFAULT_PAGE_SIZE) : Math.max(rows.length, 1);
	const { ordered, matching, pages, current, position, isShown } = arrangeRows(rows, columns, { query, sort, page, size });

	const sortBy = (index: number) => {
		setPage(0);
		setSort((now) => (now?.index !== index ? { index, descending: false } : now.descending ? null : { index, descending: true }));
	};
	const canSort = (index: number) => !!view.sortable && !!head && !['number', 'action'].includes(columnAt(index).type);

	return (
		<div className="grid gap-2">
			{view.search && (
				<Input
					type="search"
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setPage(0);
					}}
					placeholder="Search"
					aria-label="Search the table"
					className="max-w-xs"
				/>
			)}
			<div className="overflow-x-auto">
				<table className="w-full border-collapse text-left text-sm">
					{caption && <caption className="mb-2 text-left opacity-70">{plain(caption)}</caption>}
					{head && (
						<thead>
							<tr>
								{head.map((value, index) => (
									<th
										key={index}
										className={`border border-current/15 bg-current/5 px-3 py-2 font-semibold ${widthOf(index)}`}
										aria-sort={sort?.index === index ? (sort.descending ? 'descending' : 'ascending') : undefined}
									>
										{canSort(index) ? (
											<button type="button" className="inline-flex items-center gap-1 font-semibold" onClick={() => sortBy(index)}>
												{plain(value)}
												{sort?.index === index ? sort.descending ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" /> : <ChevronsUpDown className="size-3.5 opacity-50" />}
											</button>
										) : (
											plain(value)
										)}
									</th>
								))}
							</tr>
						</thead>
					)}
					<tbody>
						{ordered.map((row, order) => (
							<tr key={order} hidden={!isShown(row)}>
								{row.map((value, index) => (
									<td key={index} className={`border border-current/15 px-3 py-2 ${widthOf(index)}`}>
										{cellContent(value, columnAt(index), (position.get(row) ?? 0) + 1, copyButton)}
									</td>
								))}
							</tr>
						))}
						{matching.length === 0 && (
							<tr>
								<td colSpan={Math.max(head?.length ?? 0, 1)} className="border border-current/15 px-3 py-2 opacity-70">No rows match.</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>
			{view.pagination && pages > 1 && (
				<div className="flex items-center justify-end gap-2 text-sm">
					<span className="opacity-70">Page {current + 1} of {pages}</span>
					<Button type="button" variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
					<Button type="button" variant="outline" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button>
				</div>
			)}
		</div>
	);
}
