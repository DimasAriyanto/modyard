/**
 * Turns a page document into markup. Used by the public page (on the server) and by the editor
 * canvas (in the browser), so it has no hooks and no 'use client'.
 *
 * Layout follows the width of the page container, not of the window (container queries), so the
 * editor can preview tablet and phone layouts by narrowing the canvas.
 */
import type { HTMLAttributes } from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '@/libs/utils';
import type { TBlockData, TPageColumn, TPageElement, TPageDocument, TPageSection } from '@/modules/page-builder/contracts';
import type { TFlowSource } from '@/modules/page-builder/ui/flow';
import { uiOf } from '@/modules/page-builder/elements/ui';
import { BLOCK_ITEM_TYPES, ELEMENT_LABELS, ITEM_TYPES } from '@/modules/page-builder/ui/document';
import { BlockView } from './render/blocks';
import { ImageLayer } from './render/image-layer';
import { columnClasses, flowClasses } from './render/column-style';
import { elementBody, elementClasses, fillsColumn, type TInlineEdit } from './render/elements';
import type { TItemControls } from './render/item-controls';
import type { TItemOp } from '@/modules/page-builder/ui/document';
import { SectionDivider, type TDividerFill } from './render/divider';
import { RevealOnScroll } from './render/reveal';
import { rowClasses, sectionClasses, stretches } from './render/section-style';

/** Present only in the editor, where nodes can be clicked to select them */
export type TRendererEditor = {
	selectedId: string | null;
	onSelect: (id: string) => void;
	/** Makes a node draggable and a place to drop on */
	dragProps?: (id: string) => HTMLAttributes<HTMLElement>;
	/** Where the thing being dragged would land */
	drop?: { id: string; after: boolean } | null;
	/** Dashed borders around every section, column and element */
	guides?: boolean;
	/** Called with the new text of an element typed over on the canvas */
	onText?: (id: string, path: string, text: string) => void;
	/** Called when an item is added to or taken out of a list on the canvas */
	onItems?: (id: string, op: TItemOp, focus?: boolean) => void;
	/** The item that should receive the cursor, after one was added or removed */
	itemFocus?: { id: string; index: number; seq: number } | null;
	/** Called when an element that is changed in a dialog, such as an icon, is double-clicked */
	onEdit?: (id: string) => void;
	/** Shortcuts floating over the selected node */
	toolbar?: (id: string) => React.ReactNode;
	/** A handle on the edge of the selected column, for changing its width */
	resizer?: (columnId: string) => React.ReactNode;
};

// Spelled out because Tailwind only sees class names that appear literally in the source
const SPAN_MOBILE = ['', 'col-span-1', 'col-span-2', 'col-span-3', 'col-span-4', 'col-span-5', 'col-span-6', 'col-span-7', 'col-span-8', 'col-span-9', 'col-span-10', 'col-span-11', 'col-span-12'];
const SPAN_TABLET = ['', '@2xl:col-span-1', '@2xl:col-span-2', '@2xl:col-span-3', '@2xl:col-span-4', '@2xl:col-span-5', '@2xl:col-span-6', '@2xl:col-span-7', '@2xl:col-span-8', '@2xl:col-span-9', '@2xl:col-span-10', '@2xl:col-span-11', '@2xl:col-span-12'];
const SPAN_DESKTOP = ['', '@5xl:col-span-1', '@5xl:col-span-2', '@5xl:col-span-3', '@5xl:col-span-4', '@5xl:col-span-5', '@5xl:col-span-6', '@5xl:col-span-7', '@5xl:col-span-8', '@5xl:col-span-9', '@5xl:col-span-10', '@5xl:col-span-11', '@5xl:col-span-12'];

/** Click handling, dragging and outline for a node in the editor */
function editorProps(editor: TRendererEditor | undefined, id: string) {
	if (!editor) return {};

	return {
		'data-node': id,
		onClick: (event: React.MouseEvent) => {
			event.preventDefault();
			event.stopPropagation();
			editor.onSelect(id);
		},
		...editor.dragProps?.(id),
	};
}

/** A bar on the side of a node where the dragged one would be inserted */
const DROP_BEFORE = { vertical: 'shadow-[0_-4px_0_0_var(--color-sky-500)]', horizontal: 'shadow-[-4px_0_0_0_var(--color-sky-500)]' };
const DROP_AFTER = { vertical: 'shadow-[0_4px_0_0_var(--color-sky-500)]', horizontal: 'shadow-[4px_0_0_0_var(--color-sky-500)]' };

function outline(editor: TRendererEditor | undefined, id: string, axis: 'vertical' | 'horizontal' = 'vertical') {
	if (!editor) return undefined;

	return cn(
		'relative cursor-pointer outline-offset-2 hover:outline-1 hover:outline-dashed hover:outline-primary/60',
		// Only the innermost node under the pointer shows its handle
		'[&:hover:not(:has([data-node]:hover))>[data-grip]]:opacity-100',
		editor.guides && 'z-1 outline-1 outline-dashed outline-border',
		// Raised, so the outline, which is drawn outside the box, is not covered by the sections around it
		'hover:z-10',
		editor.selectedId === id && 'z-10 outline-2 outline-solid outline-primary hover:outline-2 hover:outline-solid hover:outline-primary [&>[data-grip]]:opacity-100',
		editor.drop?.id === id && (editor.drop.after ? DROP_AFTER : DROP_BEFORE)[axis],
	);
}

/** Shows that a node can be dragged. The node itself is what drags */
function grip(editor: TRendererEditor | undefined, position = '-top-2.5') {
	if (!editor?.dragProps) return null;

	return (
		<span
			data-grip
			aria-hidden
			className={cn('absolute right-1 z-10 flex h-5 cursor-grab items-center rounded-sm border border-primary bg-background px-1 text-foreground opacity-0 shadow-xs', position)}
		>
			<GripVertical className="size-3" />
		</span>
	);
}

/** The shortcuts of the selected node. Sections have it inside their corner, as the page frame would cut it off above the first one */
function selectedBar(editor: TRendererEditor | undefined, id: string, position = '-top-9 left-0') {
	if (!editor?.toolbar || editor.selectedId !== id) return null;

	return <div className={cn('absolute z-30', position)}>{editor.toolbar(id)}</div>;
}

const INLINE_TYPES = ['text', 'heading', 'paragraph', 'quote', 'rich-text', 'button', 'list', 'image', 'table-of-contents', 'accordion', 'preformatted', 'table', 'info-grid', 'card-grid', 'pipeline', 'testimonials'];

/** The add and remove buttons of the items of a selected element or section. None for anything else */
function itemControls(editor: TRendererEditor, id: string, active: boolean, listed: boolean, items: unknown[] | undefined): TItemControls | undefined {
	if (!active || !editor.onItems || !listed || !items) return undefined;
	const focus = editor.itemFocus?.id === id ? editor.itemFocus : undefined;

	return { count: items.length, onChange: (op, moveCursor) => editor.onItems?.(id, op, moveCursor), focus: focus && { index: focus.index, seq: focus.seq } };
}

/** Whether the text of this element is typed in place on the canvas */
function inlineEdit(editor: TRendererEditor | undefined, element: TPageElement): TInlineEdit | undefined {
	if (!editor?.onText || !(INLINE_TYPES.includes(element.type) || uiOf(element.type)?.inline)) return undefined;

	const active = editor.selectedId === element.id;
	const controls = itemControls(editor, element.id, active, (ITEM_TYPES as readonly string[]).includes(element.type), (element.content as { items?: unknown[] }).items);

	return { active, onText: (path, text) => editor.onText?.(element.id, path, text), items: controls };
}

const placeholder = (label: string) => <div className="rounded-md border border-dashed border-current/30 p-3 text-center text-sm opacity-60">{label}</div>;

type TListProps = { elements: TPageElement[]; flow: TFlowSource | undefined; document: TPageDocument; data?: TBlockData; editor?: TRendererEditor };

/** The elements of a column or of a group, laid out one under the other or side by side. A group is an element that holds such a list */
function ElementList({ elements, flow, document, data, editor }: TListProps) {
	return (
		<div className={cn(flowClasses(flow), elements.some(fillsColumn) && 'flex-1')}>
			{elements.map((element) => {
				const body =
					element.type === 'group' ? (
						element.content.elements.length > 0 || editor ? (
							<ElementList elements={element.content.elements} flow={element.content} document={document} data={data} editor={editor} />
						) : null
					) : (
						elementBody(element, document, data?.[element.id], !!editor, inlineEdit(editor, element))
					);
				if (!body && !editor) return null;

				return (
					<div key={element.id} data-width={element.settings.width ?? 'auto'} {...editorProps(editor, element.id)} onDoubleClick={editor && element.type === 'icon' ? () => editor.onEdit?.(element.id) : undefined} className={cn(elementClasses(element, !!editor), fillsColumn(element) && 'relative min-h-48 flex-1', outline(editor, element.id))}>
						{/* An iframe or player would swallow the click that selects the element */}
						<div className={cn(editor && (element.type === 'video' || element.type === 'form') && 'pointer-events-none', fillsColumn(element) && 'absolute inset-0')}>
							{body ?? placeholder(`Empty ${ELEMENT_LABELS[element.type].toLowerCase()}`)}
						</div>
						{editor && element.type === 'group' && element.content.elements.length === 0 && placeholder('Empty group')}
						{editor && element.settings.hideOn?.length ? <p className="mt-1 text-[11px] opacity-70">Hidden on {element.settings.hideOn.join(', ')}</p> : null}
						{grip(editor)}
						{selectedBar(editor, element.id, element.settings.width === 'fit' && element.settings.align === 'right' ? '-top-9 right-0' : undefined)}
					</div>
				);
			})}
		</div>
	);
}

type TColumnProps = { column: TPageColumn; document: TPageDocument; data?: TBlockData; editor?: TRendererEditor; grid?: boolean };

function Column({ column, document, data, editor, grid }: TColumnProps) {
	return (
		<div
			{...editorProps(editor, column.id)}
			// Animated only on the real page, where RevealOnScroll runs
			data-animate={!editor && column.settings?.animation && column.settings.animation !== 'none' ? column.settings.animation : undefined}
			className={cn(
				'flex min-w-0 flex-col',
				columnClasses(column.settings, !!editor, grid),
				SPAN_MOBILE[column.width.mobile],
				SPAN_TABLET[column.width.tablet],
				SPAN_DESKTOP[column.width.desktop],
				outline(editor, column.id, 'horizontal'),
			)}
		>
			{column.settings?.image && <ImageLayer src={column.settings.image} focus={column.settings.focus} overlay={column.settings.overlay} />}
			{/* Its own box, so "the last element" is the last one and not the handle or bar that follow it */}
			<ElementList elements={column.elements} flow={column.settings} document={document} data={data} editor={editor} />
			{editor && column.elements.length === 0 && placeholder('Empty column')}
			{grip(editor)}
			{selectedBar(editor, column.id)}
			{editor?.selectedId === column.id && editor.resizer?.(column.id)}
		</div>
	);
}

/** What a shape along a section's edge is filled with: the background of the section on the other side. A picture has no one colour, so it leaves the page's */
const fillOf = (section: TPageSection | undefined): TDividerFill => (section && !section.settings.image ? section.settings.background : 'none');

type TSectionProps = { section: TPageSection; document: TPageDocument; data?: TBlockData; editor?: TRendererEditor; before?: TPageSection; after?: TPageSection };

function Section({ section, document, data, editor, before, after }: TSectionProps) {
	const { background, width, image, overlay, focus, animation } = section.settings;
	const container = width !== 'full' && ['mx-auto px-4 @2xl:px-6', width === 'narrow' ? 'max-w-3xl' : 'max-w-7xl'];

	return (
		<section
			{...editorProps(editor, section.id)}
			data-background={background}
			data-animate={!editor && animation && animation !== 'none' ? animation : undefined}
			className={cn(sectionClasses(section.settings, !!editor), outline(editor, section.id))}
		>
			{image && <ImageLayer src={image} focus={focus} overlay={overlay} />}
			{section.settings.dividerTop && <SectionDivider edge="top" divider={section.settings.dividerTop} fill={fillOf(before)} />}
			{section.settings.dividerBottom && <SectionDivider edge="bottom" divider={section.settings.dividerBottom} fill={fillOf(after)} />}
			{section.block ? (
				<div className={cn(container, 'w-full')}>
					<BlockView
						block={section.block}
						data={data?.[section.id]}
						editing={!!editor}
						inline={
							editor?.onText
								? {
										active: editor.selectedId === section.id,
										onText: (path, text) => editor.onText?.(section.id, path, text),
										items: itemControls(editor, section.id, editor.selectedId === section.id, (BLOCK_ITEM_TYPES as readonly string[]).includes(section.block.type), (section.block as { items?: unknown[] }).items),
									}
								: undefined
						}
					/>
				</div>
			) : (
				<div className={cn(rowClasses(section.settings), container, stretches(section.settings) && 'flex-1')}>
					{section.columns.map((column) => (
						<Column key={column.id} column={column} document={document} data={data} editor={editor} grid={section.settings.layout === 'grid'} />
					))}
				</div>
			)}
			{/* Inside the section, so the first one's handle is not cut off by the page frame */}
			{grip(editor, 'top-1')}
			{selectedBar(editor, section.id, 'top-1 left-1')}
		</section>
	);
}

/** `data` fills the blocks that list posts, pictures or files */
export function PageRenderer({ document, data, editor }: { document: TPageDocument; data?: TBlockData; editor?: TRendererEditor }) {
	return (
		<div className="@container">
			{!editor && <RevealOnScroll />}
			{document.sections.map((section, index) => (
				<Section key={section.id} section={section} document={document} data={data} editor={editor} before={document.sections[index - 1]} after={document.sections[index + 1]} />
			))}
		</div>
	);
}
