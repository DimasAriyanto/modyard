'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, ListTree, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/libs/utils';
import type { TPageDocument, TPageElement } from '@/modules/page-builder/contracts';
import { findNode } from '@/modules/page-builder/ui/document';
import { nodeIcon, nodeLabel } from './tools';

interface StructureProps {
	document: TPageDocument;
	selectedId: string | null;
	onSelect: (id: string) => void;
	onEdit: (id: string) => void;
	onRemove: (id: string) => void;
}

type TItem = { id: string; children: TItem[] };

const elementItem = (element: TPageElement): TItem => ({ id: element.id, children: element.type === 'group' ? element.content.elements.map(elementItem) : [] });

/** The "Structure" tab: the page as a tree */
export function Structure({ document, selectedId, onSelect, onEdit, onRemove }: StructureProps) {
	const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

	const tree: TItem[] = document.sections.map((section) => ({
		id: section.id,
		children: section.columns.map((column) => ({
			id: column.id,
			children: column.elements.map(elementItem),
		})),
	}));

	const toggle = (id: string) =>
		setCollapsed((current) => {
			const next = new Set(current);
			if (!next.delete(id)) next.add(id);
			return next;
		});

	const rows = (items: TItem[]) =>
		items.map(({ id, children }) => {
			const node = findNode(document, id)!;
			const Icon = nodeIcon(node);
			const label = nodeLabel(node);
			const open = !collapsed.has(id);

			return (
				<div key={id} role="treeitem" aria-expanded={children.length ? open : undefined} aria-selected={selectedId === id} className="grid gap-1">
					<div className={cn('flex items-center gap-1 rounded-md px-1', selectedId === id ? 'bg-muted text-primary' : 'hover:bg-muted/50')}>
						{children.length ? (
							<Button variant="ghost" size="sm" className="size-6 shrink-0 p-0" onClick={() => toggle(id)} aria-label={`${open ? 'Close' : 'Open'} ${label}`}>
								{open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
							</Button>
						) : (
							<span className="size-6 shrink-0" />
						)}
						<button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left text-sm" onClick={() => onSelect(id)}>
							<Icon className="text-muted-foreground size-4 shrink-0" />
							<span className="truncate">{label}</span>
						</button>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="sm" className="size-6 shrink-0 p-0" aria-label={`Manage ${label}`}>
									<MoreVertical className="size-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem onSelect={() => onEdit(id)}>
									<Pencil />
									Edit
								</DropdownMenuItem>
								<DropdownMenuSeparator />
								<DropdownMenuItem variant="destructive" disabled={node.kind === 'column' && node.count === 1} onSelect={() => onRemove(id)}>
									<Trash2 />
									Delete
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
					{children.length > 0 && open && (
						<div role="group" className="border-border ml-4 grid gap-1 border-l pl-1.5">
							{rows(children)}
						</div>
					)}
				</div>
			);
		});

	return (
		<div className="grid gap-4">
			<div className="grid gap-1 px-1">
				<h3 className="text-sm font-semibold">Page structure</h3>
				<p className="text-muted-foreground text-xs leading-relaxed">Pick a node to find it on the page.</p>
			</div>
			{tree.length ? (
				<div role="tree" aria-label="Page structure" className="grid gap-1">
					{rows(tree)}
				</div>
			) : (
				<div className="text-muted-foreground flex min-h-48 flex-col items-center justify-center gap-2 rounded-md border border-dashed p-4 text-center text-xs">
					<ListTree className="size-5" />
					Nothing here yet. Add a section from the Components tab.
				</div>
			)}
		</div>
	);
}
