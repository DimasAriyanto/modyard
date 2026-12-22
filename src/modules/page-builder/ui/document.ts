/** Pure edits on a page document. Every function returns a new document */
import {
	FIT_BY_DEFAULT,
	flattenElements,
	GROUP_MAX_DEPTH,
	groupDepth,
	mapElements,
	maxColumns,
	type TBlockType,
	type TElementType,
	type TGroupElement,
	type TPageBlock,
	type TPageColumn,
	type TPageDocument,
	type TPageElement,
	type TPageSection,
} from '@/modules/page-builder/contracts';

import { ELEMENT_CONTENT, ELEMENT_ORDER, type TMovedType } from '@/modules/page-builder/elements/content';
import { flowFor, setFlowFor } from '@/modules/page-builder/ui/flow';

import { createId } from '@/modules/page-builder/ids';

export { createId };

/** The names of the elements that are still defined here. The others carry their own name in their folder */
const LEGACY_LABELS: Record<Exclude<TElementType, TMovedType>, string> = {
	text: 'Text',
	heading: 'Heading',
	paragraph: 'Paragraph',
	'rich-text': 'Rich text',
	image: 'Image',
	button: 'Button',
	list: 'List',
	quote: 'Quote',
	video: 'Video',
	accordion: 'Accordion',
	icon: 'Icon',
	social: 'Social icons',
	preformatted: 'Preformatted',
	table: 'Table',
	// "Grid" is the name of a section layout, so these two are named after what they show
	'info-grid': 'Key facts',
	'card-grid': 'Cards',
	pipeline: 'Pipeline',
	testimonials: 'Testimonials',
	'image-collage': 'Collage',
	'table-of-contents': 'Contents',
	form: 'Form',
	group: 'Group',
};

/** In the order of the tool list */
export const ELEMENT_LABELS = Object.fromEntries(
	ELEMENT_ORDER.map((type) => [type, type in ELEMENT_CONTENT ? ELEMENT_CONTENT[type as TMovedType].label : LEGACY_LABELS[type as Exclude<TElementType, TMovedType>]]),
) as Record<TElementType, string>;

export const BLOCK_LABELS: Record<TBlockType, string> = {
	hero: 'Hero',
	carousel: 'Carousel',
	'card-carousel': 'Card carousel',
	gallery: 'Gallery',
	milestones: 'Milestones',
	'latest-posts': 'Latest posts',
	album: 'Gallery album',
	downloads: 'Download center',
	separator: 'Separator',
	catalog: 'Products & services',
};

/** The starting content of the elements that are still defined here. The others carry theirs in their folder */
const LEGACY_CONTENT: { [T in Exclude<TElementType, TMovedType>]: Extract<TPageElement, { type: T }>['content'] } = {
	text: { html: '<p>Write something here.</p>' },
	heading: { text: 'Heading', level: 2 },
	paragraph: { text: 'Write something here.' },
	'rich-text': { html: '' },
	image: { url: '', alt: '', caption: '', link: '' },
	button: { label: 'Button', url: '', variant: 'primary', newTab: false },
	list: { items: ['First item'], ordered: false },
	quote: { text: 'Quote', author: '' },
	video: { url: '' },
	accordion: { items: [{ title: 'Question', text: 'Answer' }] },
	social: { items: [{ network: 'facebook', url: '' }, { network: 'instagram', url: '' }], size: 'sm', shape: 'circle', fill: 'soft' },
	icon: { name: 'Star', link: '' },
	preformatted: { text: 'Preformatted text' },
	table: { rows: [['Column 1', 'Column 2'], ['Value', 'Value']], header: true, caption: '' },
	'info-grid': { columns: 2, items: [{ label: 'Label', value: 'Value' }] },
	'card-grid': { columns: 3, items: [{ imageUrl: '', title: 'Card title', text: 'Card text', linkUrl: '', linkLabel: '' }] },
	pipeline: { direction: 'horizontal', items: [{ title: 'Step 1', text: '' }, { title: 'Step 2', text: '' }] },
	testimonials: { items: [{ quote: 'What a customer said', name: 'Name', role: '', imageUrl: '' }] },
	'image-collage': { items: [] },
	'table-of-contents': { title: 'Contents' },
	form: { form_id: '' },
	group: { flow: 'stack', elements: [] },
};

const DEFAULT_CONTENT = { ...LEGACY_CONTENT, ...Object.fromEntries(Object.entries(ELEMENT_CONTENT).map(([type, definition]) => [type, definition.defaults])) } as { [T in TElementType]: Extract<TPageElement, { type: T }>['content'] };

const DEFAULT_BLOCKS: { [T in TBlockType]: Extract<TPageBlock, { type: T }> } = {
	hero: {
		type: 'hero',
		layout: 'center',
		minHeight: 420,
		eyebrow: '',
		heading: 'Headline',
		highlight: '',
		description: 'Say what this page is about.',
		primaryLabel: '',
		primaryUrl: '',
		secondaryLabel: '',
		secondaryUrl: '',
		imageUrl: '',
		imageAlt: '',
	},
	carousel: {
		type: 'carousel',
		minHeight: 420,
		autoplay: 0,
		showArrows: true,
		showDots: true,
		items: [{ imageUrl: '', imageAlt: '', subtitle: '', title: 'First slide', text: '', linkLabel: '', linkUrl: '' }],
	},
	'card-carousel': {
		type: 'card-carousel',
		heading: '',
		perView: 3,
		items: [{ imageUrl: '', title: 'Card title', text: '', linkUrl: '', linkLabel: '' }],
	},
	gallery: { type: 'gallery', heading: '', layout: 'grid', columns: 3, aspect: 'square', showCaptions: false, lightbox: true, items: [] },
	'latest-posts': { type: 'latest-posts', heading: 'Latest posts', category_id: '', limit: 3, columns: 3 },
	album: { type: 'album', heading: '', album_id: '', columns: 3, lightbox: true },
	downloads: { type: 'downloads', heading: '', collection_id: '' },
	milestones: { type: 'milestones', heading: '', variant: 'timeline', items: [{ period: '2027', title: 'Milestone', text: '' }] },
	separator: { type: 'separator', label: '', line: 'solid', align: 'center' },
	catalog: { type: 'catalog', heading: 'Our services', source: 'product', item_ids: [], columns: 3, showPrice: true, detail: true, buttonLabel: '', buttonUrl: '' },
};

/** Ready-made rows: a few elements already laid out, added to the page in one go */
export const READY_LABELS = { 'icon-text': 'Icon + text', 'two-buttons': 'Two buttons' } as const;
export type TReadyType = keyof typeof READY_LABELS;

export function createReady(type: TReadyType): TPageElement {
	const row = (content: Omit<TGroupElement['content'], 'flow'>): TGroupElement => ({
		id: createId(),
		type: 'group',
		settings: { align: 'left' },
		content: { flow: 'row', spacing: 'md', ...content },
	});
	const part = (kind: TElementType, content: object, align: 'left' | 'center' | 'right' = 'left') => ({ id: createId(), type: kind, settings: { align }, content }) as TPageElement;

	if (type === 'icon-text') {
		return row({
			justify: 'left',
			itemsAlign: 'top',
			elements: [
				part('icon', { name: 'Star', link: '', size: 'md', shape: 'circle', fill: 'soft' }),
				part('text', { html: '<h3>Feature title</h3><p>Say what it does in a sentence or two.</p>' }),
			],
		});
	}

	return row({
		justify: 'center',
		itemsAlign: 'center',
		elements: [
			part('button', { label: 'Get started', url: '', variant: 'primary', newTab: false }, 'center'),
			part('button', { label: 'Learn more', url: '', variant: 'outline', newTab: false }, 'center'),
		],
	});
}

export const createElement = (type: TElementType) =>
	({ id: createId(), type, settings: { align: 'left', ...((FIT_BY_DEFAULT as readonly string[]).includes(type) && { width: 'fit' }) }, content: structuredClone(DEFAULT_CONTENT[type]) }) as TPageElement;

const createColumn = (desktop: number): TPageColumn => ({
	id: createId(),
	width: { desktop, tablet: desktop === 12 ? 12 : 6, mobile: 12 },
	elements: [],
});

/** Columns are given as a number of equal ones, or as their widths out of 12 */
export const createSection = (columns: number | number[]): TPageSection => ({
	id: createId(),
	settings: { background: 'none', padding: 'md', width: 'contained' },
	columns: (typeof columns === 'number' ? Array<number>(columns).fill(12 / columns) : columns).map(createColumn),
});

export function createBlockSection(type: TBlockType): TPageSection {
	return {
		id: createId(),
		// These two run edge to edge
		settings: {
			background: 'none',
			padding: type === 'carousel' || type === 'hero' ? 'none' : type === 'separator' ? 'sm' : 'md',
			width: type === 'carousel' || type === 'hero' ? 'full' : 'contained',
		},
		block: structuredClone(DEFAULT_BLOCKS[type]),
		columns: [],
	};
}

export type TNode =
	| { kind: 'section'; section: TPageSection; index: number; count: number }
	| { kind: 'column'; section: TPageSection; column: TPageColumn; index: number; count: number }
	// `groups` are the groups around the element, outermost first. `index` and `count` are within the list that holds it
	| { kind: 'element'; section: TPageSection; column: TPageColumn; element: TPageElement; index: number; count: number; groups: TGroupElement[] };

/** Looks for an element in a list of elements, and in the groups inside it */
function findElement(elements: TPageElement[], id: string, groups: TGroupElement[] = []): { element: TPageElement; index: number; count: number; groups: TGroupElement[] } | null {
	for (const [index, element] of elements.entries()) {
		if (element.id === id) return { element, index, count: elements.length, groups };
		if (element.type === 'group') {
			const found = findElement(element.content.elements, id, [...groups, element]);
			if (found) return found;
		}
	}

	return null;
}

/** The id of the column or group that holds the node's element */
export const containerId = (node: Extract<TNode, { kind: 'element' }>) => node.groups.at(-1)?.id ?? node.column.id;

export function findNode(document: TPageDocument, id: string | null): TNode | null {
	if (!id) return null;

	for (const [index, section] of document.sections.entries()) {
		if (section.id === id) return { kind: 'section', section, index, count: document.sections.length };

		for (const [columnIndex, column] of section.columns.entries()) {
			if (column.id === id) return { kind: 'column', section, column, index: columnIndex, count: section.columns.length };

			const found = findElement(column.elements, id);
			if (found) return { kind: 'element', section, column, ...found };
		}
	}

	return null;
}

/** Applies `edit` to whichever list holds the node */
function editSiblings(document: TPageDocument, id: string, edit: <T extends { id: string }>(list: T[], index: number) => T[]): TPageDocument {
	const apply = <T extends { id: string }>(list: T[]) => {
		const index = list.findIndex((item) => item.id === id);
		return index < 0 ? list : edit(list, index);
	};
	// An element may sit inside a group, so the groups are searched too
	const applyElements = (list: TPageElement[]): TPageElement[] => {
		if (list.some((item) => item.id === id)) return apply(list);

		return list.map((item) => (item.type === 'group' ? { ...item, content: { ...item.content, elements: applyElements(item.content.elements) } } : item));
	};

	return {
		sections: apply(document.sections).map((section) => ({
			...section,
			columns: apply(section.columns).map((column) => ({ ...column, elements: applyElements(column.elements) })),
		})),
	};
}

export const moveNode = (document: TPageDocument, id: string, offset: -1 | 1) =>
	editSiblings(document, id, (list, index) => {
		const target = index + offset;
		if (target < 0 || target >= list.length) return list;

		const next = [...list];
		[next[index], next[target]] = [next[target], next[index]];
		return next;
	});

/** A section keeps at least one column */
export function removeNode(document: TPageDocument, id: string): TPageDocument {
	const node = findNode(document, id);
	if (node?.kind === 'column' && node.count === 1) return document;

	return editSiblings(document, id, (list, index) => list.filter((_, i) => i !== index));
}

/** A copy with new ids, for the elements inside a group as well */
function copyElement(element: TPageElement): TPageElement {
	const copy = { ...structuredClone(element), id: createId() } as TPageElement;

	return copy.type === 'group' ? { ...copy, content: { ...copy.content, elements: copy.content.elements.map(copyElement) } } : copy;
}

/** Copies a section or element, placed right after the original */
export function duplicateNode(document: TPageDocument, id: string): TPageDocument {
	const node = findNode(document, id);

	if (node?.kind === 'section') {
		const copy: TPageSection = {
			...structuredClone(node.section),
			id: createId(),
			columns: node.section.columns.map((column) => ({
				...structuredClone(column),
				id: createId(),
				elements: column.elements.map(copyElement),
			})),
		};
		return { sections: document.sections.toSpliced(node.index + 1, 0, copy) };
	}

	if (node?.kind === 'element') return editList(document, containerId(node), (list) => list.toSpliced(node.index + 1, 0, copyElement(node.element)));

	return document;
}

export const addSection = (document: TPageDocument, section: TPageSection): TPageDocument => ({
	sections: [...document.sections, section],
});

export const updateSection = (document: TPageDocument, id: string, edit: (section: TPageSection) => TPageSection): TPageDocument => ({
	sections: document.sections.map((section) => (section.id === id ? edit(section) : section)),
});

export const addColumn = (document: TPageDocument, sectionId: string) =>
	updateSection(document, sectionId, (section) =>
		section.columns.length >= maxColumns(section) ? section : { ...section, columns: [...section.columns, createColumn(6)] },
	);

export const updateColumn = (document: TPageDocument, id: string, edit: (column: TPageColumn) => TPageColumn): TPageDocument => ({
	sections: document.sections.map((section) => ({
		...section,
		columns: section.columns.map((column) => (column.id === id ? edit(column) : column)),
	})),
});

/** The screens a column has its own width on */
export type TWidthDevice = keyof TPageColumn['width'];

/** The column after this one on the same line of its row at this screen size, or null. A line holds 12 parts, so a column that wraps to the next line has no neighbour to give or take width from. A grid section places its columns by itself */
export function neighbourColumn(section: TPageSection, columnId: string, device: TWidthDevice): TPageColumn | null {
	if (section.block || section.settings.layout === 'grid') return null;
	let used = 0;
	let previous: string | null = null;
	for (const column of section.columns) {
		const wraps = used + column.width[device] > 12;
		used = wraps ? column.width[device] : used + column.width[device];
		if (previous === columnId) return wraps ? null : column;
		previous = column.id;
	}

	return null;
}

/** Gives the column `parts` of the 12 on this screen and takes or returns the difference to its neighbour, so the line keeps its total. Neither goes under 1 part */
export function resizeColumn(document: TPageDocument, columnId: string, device: TWidthDevice, parts: number): TPageDocument {
	const section = document.sections.find((candidate) => candidate.columns.some((column) => column.id === columnId));
	const column = section?.columns.find((candidate) => candidate.id === columnId);
	const neighbour = section && neighbourColumn(section, columnId, device);
	if (!section || !column || !neighbour) return document;

	const total = column.width[device] + neighbour.width[device];
	const own = Math.min(Math.max(Math.round(parts), 1), total - 1);
	if (own === column.width[device]) return document;

	return updateSection(document, section.id, (current) => ({
		...current,
		columns: current.columns.map((candidate) =>
			candidate.id === columnId
				? { ...candidate, width: { ...candidate.width, [device]: own } }
				: candidate.id === neighbour.id
					? { ...candidate, width: { ...candidate.width, [device]: total - own } }
					: candidate,
		),
	}));
}

/** Sets one text inside a value, found by its path: `label`, `items.2` or `items.2.title`. A path that is not a text changes nothing */
function setTextAt<T>(root: T, path: string, value: string): T {
	const set = (node: unknown, keys: string[]): unknown => {
		const [key, ...rest] = keys;
		if (Array.isArray(node)) {
			const index = Number(key);
			if (!Number.isInteger(index) || index < 0 || index >= node.length) return node;

			return node.map((item, at) => (at === index ? (rest.length ? set(item, rest) : typeof item === 'string' ? value : item) : item));
		}
		if (node && typeof node === 'object' && key in node) {
			const current = (node as Record<string, unknown>)[key];
			const next = rest.length ? set(current, rest) : typeof current === 'string' ? value : current;

			return { ...node, [key]: next };
		}

		return node;
	};

	return set(root, path.split('.')) as T;
}

/** Sets one text of an element, found by its path in the content of the element */
export const setContentText = (element: TPageElement, path: string, value: string): TPageElement => ({ ...element, content: setTextAt(element.content, path, value) }) as TPageElement;

/** Elements made of items that can be added and removed on the canvas */
export const ITEM_TYPES = ['list', 'accordion', 'info-grid', 'card-grid', 'pipeline', 'testimonials'] as const;
export const MAX_ITEMS = 50;

export type TItemOp = { kind: 'add'; after: number } | { kind: 'remove'; index: number };

/** Adds an empty item after the given one, or takes one out of `content.items`. The last item stays, so the element never vanishes from the canvas */
function changeList<T extends { items: unknown[] }>(content: T, op: TItemOp, fallback: unknown): T {
	const items = content.items;

	if (op.kind === 'remove') {
		if (items.length <= 1 || op.index < 0 || op.index >= items.length) return content;

		return { ...content, items: items.filter((_, at) => at !== op.index) };
	}
	if (items.length >= MAX_ITEMS) return content;
	// An item has the shape of the one it follows, with its texts cleared
	const sample = items[Math.min(Math.max(op.after, 0), items.length - 1)] ?? fallback;
	const blank = typeof sample === 'string' ? '' : Object.fromEntries(Object.entries(sample as Record<string, unknown>).map(([key, value]) => [key, typeof value === 'string' ? '' : value]));
	const at = Math.min(Math.max(op.after + 1, 0), items.length);

	return { ...content, items: [...items.slice(0, at), blank, ...items.slice(at)] };
}

/** Adds or takes out an item of an element. Anything else changes nothing */
export function changeItems(element: TPageElement, op: TItemOp): TPageElement {
	if (!(ITEM_TYPES as readonly string[]).includes(element.type)) return element;
	const content = element.content as { items: unknown[] };
	const next = changeList(content, op, (DEFAULT_CONTENT[element.type as (typeof ITEM_TYPES)[number]] as { items: unknown[] }).items[0]);

	return next === content ? element : ({ ...element, content: next } as TPageElement);
}

/** Blocks made of items that can be added and removed on the canvas */
export const BLOCK_ITEM_TYPES = ['milestones'] as const;

/** The same for a block */
export function changeBlockItems(block: TPageBlock, op: TItemOp): TPageBlock {
	if (!(BLOCK_ITEM_TYPES as readonly string[]).includes(block.type)) return block;
	const sample = (DEFAULT_BLOCKS[block.type as (typeof BLOCK_ITEM_TYPES)[number]] as { items: unknown[] }).items[0];

	return changeList(block as TPageBlock & { items: unknown[] }, op, sample);
}

/** Sets one text of a block, found by its path in the block, such as `heading` or `items.1.title` */
export const setBlockText = (block: TPageBlock, path: string, value: string): TPageBlock => setTextAt(block, path, value);

export const updateElement = (document: TPageDocument, element: TPageElement): TPageDocument => ({
	sections: document.sections.map((section) => ({
		...section,
		columns: section.columns.map((column) => ({
			...column,
			elements: mapElements(column.elements, (item) => (item.id === element.id ? element : item)),
		})),
	})),
});

/** The elements next to this one: those of its column, or of the group it sits in */
const siblingsOf = (node: Extract<TNode, { kind: 'element' }>) => node.groups.at(-1)?.content.elements ?? node.column.elements;

const levelsOf = (element: TPageElement) => (element.type === 'group' ? 1 + groupDepth(element.content.elements) : 0);

/**
 * Puts an element, and the one after it, into a new group laid out as a row or a stack. Without a next element the group
 * holds just this one, and more can be dropped in. `null` when it would nest groups too deep
 */
export function groupNode(document: TPageDocument, id: string, flow: TGroupElement['content']['flow']): { document: TPageDocument; id: string } | null {
	const node = findNode(document, id);
	if (node?.kind !== 'element') return null;

	const members = siblingsOf(node).slice(node.index, node.index + 2);
	if (node.groups.length + 1 + Math.max(...members.map(levelsOf)) > GROUP_MAX_DEPTH) return null;

	// A row starts where the first element was aligned, so a centred button stays centred
	const group: TGroupElement = {
		id: createId(),
		type: 'group',
		settings: { align: 'left' },
		content: { flow, ...(flow === 'row' ? { spacing: 'md' as const, justify: node.element.settings.align } : {}), elements: members },
	};

	return { document: editList(document, containerId(node), (list) => list.toSpliced(node.index, members.length, group)), id: group.id };
}

/** Takes the elements out of a group, into the place it had */
export function ungroupNode(document: TPageDocument, id: string): { document: TPageDocument; id: string | null } {
	const node = findNode(document, id);
	if (node?.kind !== 'element' || node.element.type !== 'group') return { document, id: null };

	const children = node.element.content.elements;

	return { document: editList(document, containerId(node), (list) => list.toSpliced(node.index, 1, ...children)), id: children[0]?.id ?? null };
}

type TElementNode = Extract<TNode, { kind: 'element' }>;
type TJustify = NonNullable<TGroupElement['content']['justify']>;

/** The row an element sits in, when the column or group around it lays its elements side by side: who holds it, and where the row sits */
export function rowOf(node: TElementNode, device: 'desktop' | 'tablet' | 'mobile' = 'desktop'): { id: string; justify: TJustify } | null {
	const group = node.groups.at(-1);
	const layout = flowFor(group ? group.content : node.column.settings, device);

	return layout.flow === 'row' ? { id: group?.id ?? node.column.id, justify: layout.justify ?? 'left' } : null;
}

/** Moves a row, held by a column or a group, to the left, the middle or the right */
export function setRowJustify(document: TPageDocument, holderId: string, justify: TJustify, device: 'desktop' | 'tablet' | 'mobile' = 'desktop'): TPageDocument {
	const holder = findNode(document, holderId);
	if (holder?.kind === 'element' && holder.element.type === 'group') return updateElement(document, { ...holder.element, content: setFlowFor(holder.element.content, device, { justify }) });

	return updateColumn(document, holderId, (column) => ({ ...column, settings: setFlowFor(column.settings ?? {}, device, { justify }) }));
}

/** Applies `edit` to the elements of the column or group with this id */
export function editList(document: TPageDocument, id: string, edit: (list: TPageElement[]) => TPageElement[]): TPageDocument {
	const inGroups = (list: TPageElement[]): TPageElement[] =>
		list.map((item) => {
			if (item.type !== 'group') return item;
			const elements = item.id === id ? edit(item.content.elements) : inGroups(item.content.elements);

			return { ...item, content: { ...item.content, elements } };
		});

	return {
		sections: document.sections.map((section) => ({
			...section,
			columns: section.columns.map((column) => ({ ...column, elements: column.id === id ? edit(column.elements) : inGroups(column.elements) })),
		})),
	};
}

export const updateBlock = (document: TPageDocument, sectionId: string, block: TPageBlock) =>
	updateSection(document, sectionId, (section) => ({ ...section, block }));

// ---------- drag and drop ----------

/** Something on the canvas, or a new node taken from the inspector */
export type TDragSource = { id: string } | { element: TElementType } | { ready: TReadyType } | { block: TBlockType } | { columns: number | number[] };

export type TDrop = {
	/** Node under the pointer, `null` for the empty space after the last section */
	targetId: string | null;
	/** Place after the target rather than before it */
	after: boolean;
	/** On a group: put the element inside it, at the end, instead of beside it. An empty group always takes it */
	into?: boolean;
};

type TKind = TNode['kind'];

export function sourceKind(document: TPageDocument, source: TDragSource): TKind | null {
	if ('element' in source || 'ready' in source) return 'element';
	if ('block' in source || 'columns' in source) return 'section';

	return findNode(document, source.id)?.kind ?? null;
}

const insertAt = <T>(list: T[], index: number, item: T) => list.toSpliced(index, 0, item);

/**
 * Where a drop would land, or `null` if it cannot go there. Elements go beside elements or into
 * columns, columns go beside columns, sections go beside sections.
 */
export function resolveDrop(document: TPageDocument, source: TDragSource, drop: TDrop) {
	const kind = sourceKind(document, source);
	const target = findNode(document, drop.targetId);
	if (!kind || (drop.targetId && !target)) return null;
	if ('id' in source && source.id === drop.targetId) return null;
	const offset = drop.after ? 1 : 0;

	if (kind === 'section') {
		if (target && target.kind !== 'section') return null;

		return { kind, index: target ? target.index + offset : document.sections.length };
	}
	if (!target) return null;

	if (kind === 'element') {
		const moving = 'id' in source ? findNode(document, source.id) : null;
		const carried = moving?.kind === 'element' ? moving.element : null;
		let place: { kind: 'element'; containerId: string; index: number; anchor: string; level: number };

		if (target.kind === 'element') {
			const holder = target.element;
			const into = holder.type === 'group' && (drop.into || holder.content.elements.length === 0);
			place = into && holder.type === 'group'
				? { kind, containerId: holder.id, index: holder.content.elements.length, anchor: holder.id, level: target.groups.length + 1 }
				: { kind, containerId: containerId(target), index: target.index + offset, anchor: holder.id, level: target.groups.length };
		} else if (target.kind === 'column') {
			place = { kind, containerId: target.column.id, index: target.column.elements.length, anchor: target.column.id, level: 0 };
		} else {
			return null;
		}

		// A group cannot go into itself, and groups nest only so deep
		if (carried?.type === 'group') {
			if (target.kind === 'element' && flattenElements([carried]).some((item) => item.id === target.element.id)) return null;
			if (place.level + 1 + groupDepth(carried.content.elements) > GROUP_MAX_DEPTH) return null;
		}
		if ((('element' in source && source.element === 'group') || 'ready' in source) && place.level + 1 > GROUP_MAX_DEPTH) return null;

		return place;
	}

	if (target.kind === 'section' || !('id' in source)) return null;
	const moving = findNode(document, source.id);
	if (moving?.kind !== 'column' || target.section.block) return null;
	if (moving.section.id !== target.section.id && (moving.count === 1 || target.section.columns.length >= maxColumns(target.section))) return null;

	return { kind, sectionId: target.section.id, index: target.section.columns.indexOf(target.column) + offset };
}

/** The document after the drop, and the node that was placed */
export function dropNode(document: TPageDocument, source: TDragSource, drop: TDrop): { document: TPageDocument; id: string } | null {
	const place = resolveDrop(document, source, drop);
	if (!place) return null;
	const moving = 'id' in source ? findNode(document, source.id) : null;

	if (place.kind === 'section') {
		const section =
			moving?.kind === 'section'
				? moving.section
				: 'block' in source
					? createBlockSection(source.block)
					: createSection('columns' in source ? source.columns : 1);
		// Taking the section out first shifts everything after it up by one
		const index = moving && moving.index < place.index ? place.index - 1 : place.index;
		const rest = document.sections.filter((item) => item.id !== section.id);

		return { document: { sections: insertAt(rest, index, section) }, id: section.id };
	}

	if (place.kind === 'element') {
		const element = moving?.kind === 'element' ? moving.element : 'ready' in source ? createReady(source.ready) : createElement((source as { element: TElementType }).element);
		const shift = moving?.kind === 'element' && containerId(moving) === place.containerId && moving.index < place.index ? 1 : 0;
		const without: TPageDocument = moving ? removeNode(document, element.id) : document;

		return {
			document: editList(without, place.containerId, (list) => insertAt(list, place.index - shift, element)),
			id: element.id,
		};
	}

	if (moving?.kind !== 'column') return null;
	const shift = moving.section.id === place.sectionId && moving.index < place.index ? 1 : 0;
	const without = {
		sections: document.sections.map((section) => ({ ...section, columns: section.columns.filter((item) => item.id !== moving.column.id) })),
	};

	return {
		document: updateSection(without, place.sectionId, (section) => ({
			...section,
			columns: insertAt(section.columns, place.index - shift, moving.column),
		})),
		id: moving.column.id,
	};
}
