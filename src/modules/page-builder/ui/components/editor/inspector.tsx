'use client';

import { createElement, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronRight, Columns3, Copy, LayoutPanelTop, Plus, Rows3, Trash2, Ungroup, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/libs/utils';
import { maxColumns, type TGroupElement, type TPageDocument, type TPageSection } from '@/modules/page-builder/contracts';
import {
	addColumn,
	dropNode,
	duplicateNode,
	findNode,
	groupNode,
	moveNode,
	rowOf,
	setRowJustify,
	ungroupNode,
	updateBlock,
	updateColumn,
	updateElement,
	updateSection,
	type TDragSource,
	type TNode,
} from '@/modules/page-builder/ui/document';
import { useCatalogSources } from '@/modules/page-builder/ui/hooks/use-page';
import { BlockFields } from './block-fields';
import { ColumnLayout, ColumnStyle } from './column-settings';
import { ElementLayout, ElementStyle, hasStyle } from './element-appearance';
import { ElementFields } from './element-fields';
import { SectionLayout, SectionStyle } from './section-settings';
import { ShapePicker, type TEdge } from './shape-picker';
import type { TViewport } from './canvas';
import { QuickLayoutGrid, ToolGrid, type TPaletteDrag } from './tool-grid';
import { BLOCK_TOOLS, ELEMENT_TOOLS, nodeIcon, nodeLabel, READY_TOOLS, SECTION_ICON } from './tools';

const SECTION_TOOLS = [{ id: 'section', label: 'Section', icon: SECTION_ICON, source: { columns: 1 } }, ...BLOCK_TOOLS];
const DESCRIPTIONS = {
	section: 'The band across the page: background, size and where it shows.',
	column: 'How wide the column is on each screen.',
	element: 'Content and appearance of this element.',
};

const idOf = (node: TNode) => (node.kind === 'element' ? node.element.id : node.kind === 'column' ? node.column.id : node.section.id);

interface InspectorProps {
	document: TPageDocument;
	selectedId: string | null;
	onSelect: (id: string | null) => void;
	/** `mergeKey` joins quick successive edits, such as typing, into one undo step */
	onChange: (document: TPageDocument, mergeKey?: string) => void;
	onRemove: (id: string) => void;
	paletteDrag: TPaletteDrag;
	/** The screen the page is shown at, so what differs between screens is edited for it */
	viewport: TViewport;
	/** Opens the dialog of ready-made sections */
	onTemplates: () => void;
	/** Shows another version of the page on the canvas without saving it, such as a shape that is pointed at. `null` brings the saved page back */
	onPreview: (document: TPageDocument | null) => void;
}

/** The "Components" tab: what can be added, or the settings of whatever is selected */
export function Inspector({ document, selectedId, onSelect, onChange, onRemove, paletteDrag, viewport, onTemplates, onPreview }: InspectorProps) {
	const node = findNode(document, selectedId);
	// The edge of a section whose shapes are being chosen, which takes over the whole panel
	const [shapeEdit, setShapeEdit] = useState<{ sectionId: string; edge: TEdge } | null>(null);
	if (shapeEdit && (node?.kind !== 'section' || node.section.id !== shapeEdit.sectionId)) setShapeEdit(null);
	// Offered only when an installed module has something to list
	const { data: catalog } = useCatalogSources();
	const sectionTools = catalog?.data?.length ? SECTION_TOOLS : SECTION_TOOLS.filter((tool) => tool.id !== 'catalog');

	/** Sections go after the selected one, else at the end. Elements go into the selected column */
	const add = (source: TDragSource) => {
		// A selected group takes the new element inside it
		const into = node?.kind === 'element' && node.element.type === 'group';
		const drop = node ? { targetId: 'element' in source ? idOf(node) : node.section.id, after: true, into } : { targetId: null, after: false };
		const dropped = dropNode(document, source, drop);
		if (!dropped) return;

		onChange(dropped.document);
		onSelect(dropped.id);
	};

	if (!node) {
		return (
			<div className="grid gap-6">
				<div className="grid gap-1 px-1">
					<h3 className="text-sm font-semibold">Start with a section</h3>
					<p className="text-muted-foreground text-xs leading-relaxed">Sections hold the columns and content. Click to add, or drag onto the page.</p>
				</div>
				<Button variant="outline" size="sm" className="justify-start" onClick={onTemplates}>
					<LayoutPanelTop className="mr-2 size-4" />
					Browse templates
				</Button>
				<ToolGrid label="Page sections" tools={sectionTools} onAdd={add} paletteDrag={paletteDrag} />
				<QuickLayoutGrid onAdd={add} paletteDrag={paletteDrag} />
			</div>
		);
	}

	const id = idOf(node);
	const block = node.section.block;
	const parents: TNode[] = [
		...(node.kind !== 'section' ? [findNode(document, node.section.id)!] : []),
		...(node.kind === 'element' ? [findNode(document, node.column.id)!, ...node.groups.map((group) => findNode(document, group.id)!)] : []),
	];
	const sideways = node.kind === 'column';

	const group = (flow: 'row' | 'stack') => {
		const result = groupNode(document, id, flow);
		if (!result) return;

		onChange(result.document);
		onSelect(result.id);
	};
	const ungroup = () => {
		const result = ungroupNode(document, id);
		onChange(result.document);
		onSelect(result.id);
	};
	const elementRow = node.kind === 'element' ? rowOf(node, viewport) : null;
	const setSection = (settings: TPageSection['settings']) => onChange(updateSection(document, node.section.id, (section) => ({ ...section, settings })));

	if (node.kind === 'section' && shapeEdit?.sectionId === node.section.id) {
		return (
			<ShapePicker
				section={node.section}
				edge={shapeEdit.edge}
				onChange={setSection}
				onPreview={(settings) => onPreview(settings ? updateSection(document, node.section.id, (section) => ({ ...section, settings })) : null)}
				onBack={() => setShapeEdit(null)}
			/>
		);
	}

	return (
		<div className="grid gap-5">
			<div className="grid gap-2">
				{parents.length > 0 && (
					<div className="flex flex-wrap items-center gap-1 px-1 text-xs">
						{parents.map((parent) => (
							<span key={idOf(parent)} className="flex items-center gap-1">
								<button type="button" onClick={() => onSelect(idOf(parent))} className="text-muted-foreground hover:underline">
									{nodeLabel(parent)}
								</button>
								<ChevronRight className="text-muted-foreground size-3" />
							</span>
						))}
					</div>
				)}
				<div className="flex items-start gap-2 px-1">
					{createElement(nodeIcon(node), { className: 'text-primary mt-0.5 size-4 shrink-0' })}
					<div className="min-w-0 flex-1">
						<h3 className="text-sm font-semibold">{nodeLabel(node)}</h3>
						<p className="text-muted-foreground text-xs leading-relaxed">{DESCRIPTIONS[node.kind]}</p>
					</div>
					<Button variant="ghost" size="sm" className="size-7 p-0" onClick={() => onSelect(parents.at(-1) ? idOf(parents.at(-1)!) : null)} aria-label="Close settings">
						<X className="size-4" />
					</Button>
				</div>
			</div>

			{node.kind === 'section' && (
				<Tabs key={node.section.id} defaultValue="content" className="grid gap-4">
					<TabsList className="grid w-full grid-cols-3">
						<TabsTrigger value="content" className="text-xs">
							Content
						</TabsTrigger>
						<TabsTrigger value="style" className="text-xs">
							Style
						</TabsTrigger>
						<TabsTrigger value="layout" className="text-xs">
							Layout
						</TabsTrigger>
					</TabsList>
					<TabsContent value="content" className="mt-0 grid gap-4">
						{!block && (
							<Button variant="outline" size="sm" disabled={node.section.columns.length >= maxColumns(node.section)} onClick={() => onChange(addColumn(document, node.section.id))}>
								<Plus className="mr-1 size-4" />
								Add column
							</Button>
						)}
						{block && <BlockFields block={block} onChange={(next) => onChange(updateBlock(document, node.section.id, next), node.section.id)} />}
					</TabsContent>
					<TabsContent value="style" className="mt-0">
						<SectionStyle section={node.section} onChange={setSection} onShape={(edge) => setShapeEdit({ sectionId: node.section.id, edge })} />
					</TabsContent>
					<TabsContent value="layout" className="mt-0">
						<SectionLayout section={node.section} onChange={setSection} />
					</TabsContent>
				</Tabs>
			)}

			{node.kind === 'column' && (
				<Tabs key={node.column.id} defaultValue="content" className="grid gap-4">
					<TabsList className="grid w-full grid-cols-3">
						<TabsTrigger value="content" className="text-xs">
							Content
						</TabsTrigger>
						<TabsTrigger value="style" className="text-xs">
							Style
						</TabsTrigger>
						<TabsTrigger value="layout" className="text-xs">
							Layout
						</TabsTrigger>
					</TabsList>
					<TabsContent value="content" className="mt-0">
						<div className="grid gap-4">
							<ToolGrid label="Ready-made" tools={READY_TOOLS} onAdd={add} paletteDrag={paletteDrag} />
							<ToolGrid label="Add element" tools={ELEMENT_TOOLS} onAdd={add} paletteDrag={paletteDrag} searchable />
						</div>
					</TabsContent>
					<TabsContent value="style" className="mt-0">
						<ColumnStyle column={node.column} onChange={(column) => onChange(updateColumn(document, column.id, () => column))} />
					</TabsContent>
					<TabsContent value="layout" className="mt-0">
						<ColumnLayout device={viewport} column={node.column} grid={node.section.settings.layout === 'grid'} onChange={(column) => onChange(updateColumn(document, column.id, () => column))} />
					</TabsContent>
				</Tabs>
			)}

			{node.kind === 'element' && (
				// Keyed by the element, so each one opens on its content
				<Tabs key={node.element.id} defaultValue="content" className="grid gap-4">
					<TabsList className={cn('grid w-full', hasStyle(node.element.type) ? 'grid-cols-3' : 'grid-cols-2')}>
						<TabsTrigger value="content" className="text-xs">
							Content
						</TabsTrigger>
						{hasStyle(node.element.type) && (
							<TabsTrigger value="style" className="text-xs">
								Style
							</TabsTrigger>
						)}
						<TabsTrigger value="layout" className="text-xs">
							Layout
						</TabsTrigger>
					</TabsList>
					<TabsContent value="content" className="mt-0 grid gap-5">
						<ElementFields device={viewport} element={node.element} onChange={(element) => onChange(updateElement(document, element), element.id)} />
					</TabsContent>
					{hasStyle(node.element.type) && (
						<TabsContent value="style" className="mt-0">
							<ElementStyle element={node.element} onChange={(element) => onChange(updateElement(document, element))} />
						</TabsContent>
					)}
					<TabsContent value="layout" className="mt-0">
						<ElementLayout row={elementRow ? { justify: elementRow.justify, onJustify: (justify) => onChange(setRowJustify(document, elementRow.id, justify as NonNullable<TGroupElement['content']['justify']>, viewport)) } : undefined} element={node.element} hiddenByColumn={node.column.settings?.hideOn ?? []} onChange={(settings) => onChange(updateElement(document, { ...node.element, settings }))} />
					</TabsContent>
				</Tabs>
			)}

			<div className="border-border grid gap-2 border-t pt-4">
				<p className="text-muted-foreground px-1 text-[11px] font-medium uppercase">Actions</p>
				<div className="grid grid-cols-2 gap-2">
					<Button variant="outline" size="sm" disabled={node.index === 0} onClick={() => onChange(moveNode(document, id, -1))}>
						{sideways ? <ArrowLeft className="mr-1 size-4" /> : <ArrowUp className="mr-1 size-4" />}
						{sideways ? 'Move left' : 'Move up'}
					</Button>
					<Button variant="outline" size="sm" disabled={node.index === node.count - 1} onClick={() => onChange(moveNode(document, id, 1))}>
						{sideways ? <ArrowRight className="mr-1 size-4" /> : <ArrowDown className="mr-1 size-4" />}
						{sideways ? 'Move right' : 'Move down'}
					</Button>
				</div>
				{node.kind === 'element' && (
					<div className="grid grid-cols-2 gap-2">
						<Button variant="outline" size="sm" disabled={!groupNode(document, id, 'row')} title="With the next element, if there is one" onClick={() => group('row')}>
							<Columns3 className="mr-1 size-4" />
							Put in a row
						</Button>
						<Button variant="outline" size="sm" disabled={!groupNode(document, id, 'stack')} title="With the next element, if there is one" onClick={() => group('stack')}>
							<Rows3 className="mr-1 size-4" />
							Put in a stack
						</Button>
					</div>
				)}
				{node.kind === 'element' && node.element.type === 'group' && (
					<Button variant="outline" size="sm" onClick={ungroup}>
						<Ungroup className="mr-1 size-4" />
						Ungroup
					</Button>
				)}
				{node.kind !== 'column' && (
					<Button variant="outline" size="sm" onClick={() => onChange(duplicateNode(document, id))}>
						<Copy className="mr-1 size-4" />
						Duplicate
					</Button>
				)}
				<Button variant="outline" size="sm" className="text-destructive" disabled={node.kind === 'column' && node.count === 1} onClick={() => onRemove(id)}>
					<Trash2 className="mr-1 size-4" />
					Delete {node.kind === 'element' ? 'element' : node.kind === 'column' ? 'column' : 'section'}
				</Button>
			</div>
		</div>
	);
}
