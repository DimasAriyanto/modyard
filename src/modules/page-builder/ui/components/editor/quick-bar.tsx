'use client';

import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Columns3, Copy, Trash2, Ungroup } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import type { TPageDocument } from '@/modules/page-builder/contracts';
import { duplicateNode, findNode, groupNode, moveNode, rowOf, setRowJustify, ungroupNode, updateElement } from '@/modules/page-builder/ui/document';
import { nodeLabel } from './tools';

const ALIGN_BUTTONS = [
	{ align: 'left', label: 'Align left', icon: AlignLeft },
	{ align: 'center', label: 'Align center', icon: AlignCenter },
	{ align: 'right', label: 'Align right', icon: AlignRight },
] as const;

interface QuickBarProps {
	document: TPageDocument;
	id: string;
	onChange: (document: TPageDocument) => void;
	onRemove: (id: string) => void;
	onSelect: (id: string | null) => void;
	device?: 'desktop' | 'tablet' | 'mobile';
}

/** Shortcuts for the selected node, floating over it on the canvas. The side panel has the same actions */
export function QuickBar({ document, id, onChange, onRemove, onSelect, device = 'desktop' }: QuickBarProps) {
	const node = findNode(document, id);
	if (!node) return null;

	const sideways = node.kind === 'column';
	const name = nodeLabel(node).toLowerCase();
	const button = 'size-7 p-0';
	// In a row, where an element sits is up to the row, so the buttons move the row
	const row = node.kind === 'element' ? rowOf(node, device) : null;

	return (
		// Clicks and drags here belong to the bar, not to the page underneath
		<div
			role="toolbar"
			aria-label={`Actions for ${name}`}
			className="bg-background text-foreground flex items-center gap-0.5 rounded-md border p-0.5 shadow-md"
			onClick={(event) => event.stopPropagation()}
			onMouseDown={(event) => event.stopPropagation()}
			draggable={false}
		>
			{/* Format tools of a text with words selected go here, and hide the actions below (see globals.css) */}
			<div data-format-slot className="flex items-center gap-0.5 empty:hidden" />
			<div data-actions className="flex items-center gap-0.5">
				{node.kind === 'element' && (
					<>
						{ALIGN_BUTTONS.map(({ align, label, icon: Icon }) => {
							const pressed = (row ? row.justify : node.element.settings.align) === align;

							return (
								<Button
									key={align}
									variant={pressed ? 'secondary' : 'ghost'}
									size="sm"
									className={button}
									aria-label={row ? `Row: ${label.toLowerCase()}` : label}
									aria-pressed={pressed}
									title={row ? `Move the row: ${label.toLowerCase()}` : label}
									onClick={() => onChange(row ? setRowJustify(document, row.id, align, device) : updateElement(document, { ...node.element, settings: { ...node.element.settings, align } }))}
								>
									<Icon className="size-4" />
								</Button>
							);
						})}
						<Separator orientation="vertical" className="mx-0.5 h-4!" />
					</>
				)}
				<Button variant="ghost" size="sm" className={button} disabled={node.index === 0} aria-label={sideways ? 'Move left' : 'Move up'} title={sideways ? 'Move left' : 'Move up'} onClick={() => onChange(moveNode(document, id, -1))}>
					{sideways ? <ArrowLeft className="size-4" /> : <ArrowUp className="size-4" />}
				</Button>
				<Button variant="ghost" size="sm" className={button} disabled={node.index === node.count - 1} aria-label={sideways ? 'Move right' : 'Move down'} title={sideways ? 'Move right' : 'Move down'} onClick={() => onChange(moveNode(document, id, 1))}>
					{sideways ? <ArrowRight className="size-4" /> : <ArrowDown className="size-4" />}
				</Button>
				{node.kind === 'element' && node.element.type === 'group' && (
					<Button
						variant="ghost"
						size="sm"
						className={button}
						aria-label="Ungroup"
						title="Ungroup: take the elements out"
						onClick={() => {
							const result = ungroupNode(document, id);
							onChange(result.document);
							onSelect(result.id);
						}}
					>
						<Ungroup className="size-4" />
					</Button>
				)}
				{node.kind === 'element' && (
					<Button
						variant="ghost"
						size="sm"
						className={button}
						disabled={!groupNode(document, id, 'row')}
						aria-label="Put in a row"
						title="Put in a row with the next element"
						onClick={() => {
							const result = groupNode(document, id, 'row');
							if (!result) return;
							onChange(result.document);
							onSelect(result.id);
						}}
					>
						<Columns3 className="size-4" />
					</Button>
				)}
				{node.kind !== 'column' && (
					<Button variant="ghost" size="sm" className={button} aria-label="Duplicate" title="Duplicate" onClick={() => onChange(duplicateNode(document, id))}>
						<Copy className="size-4" />
					</Button>
				)}
				<Button
					variant="ghost"
					size="sm"
					className={`${button} text-destructive hover:text-destructive`}
					disabled={node.kind === 'column' && node.count === 1}
					aria-label={`Delete ${name}`}
					title={`Delete ${name}`}
					onClick={() => onRemove(id)}
				>
					<Trash2 className="size-4" />
				</Button>
			</div>
		</div>
	);
}
