/** Icons and names of everything that can be put on a page */
import {
	Share2,
	Clapperboard,
	CodeXml,
	Columns3,
	ClipboardList,
	Download,
	FileText,
	GalleryHorizontal,
	GalleryHorizontalEnd,
	Grid3x3,
	Heading2,
	GalleryVerticalEnd,
	Image,
	Images,
	LayoutGrid,
	LayoutTemplate,
	List,
	ListCollapse,
	ListOrdered,
	ListTree,
	MessagesSquare,
	MousePointerClick,
	Newspaper,
	PanelsTopLeft,
	Pilcrow,
	Quote,
	SeparatorHorizontal,
	ShoppingBag,
	Smile,
	Table2,
	Rows3,
	Trophy,
	Type,
	type LucideIcon,
} from 'lucide-react';
import type { TBlockType, TElementType } from '@/modules/page-builder/contracts';
import { ELEMENT_ORDER, type TMovedType } from '@/modules/page-builder/elements/content';
import { uiOf } from '@/modules/page-builder/elements/ui';
import { BLOCK_LABELS, ELEMENT_LABELS, READY_LABELS, type TDragSource, type TNode } from '@/modules/page-builder/ui/document';

/** The icons of the elements that are still defined here. The others carry their own in their folder */
const LEGACY_ICONS: Record<Exclude<TElementType, TMovedType>, LucideIcon> = {
	text: Type,
	heading: Heading2,
	paragraph: Pilcrow,
	'rich-text': FileText,
	image: Image,
	button: MousePointerClick,
	list: List,
	quote: Quote,
	video: Clapperboard,
	accordion: ListCollapse,
	icon: Smile,
	social: Share2,
	preformatted: CodeXml,
	table: Table2,
	'info-grid': Grid3x3,
	'card-grid': LayoutGrid,
	pipeline: ListOrdered,
	testimonials: MessagesSquare,
	'image-collage': Images,
	'table-of-contents': ListTree,
	form: ClipboardList,
	group: Rows3,
};

const elementIcon = (type: TElementType) => uiOf(type)?.icon ?? LEGACY_ICONS[type as Exclude<TElementType, TMovedType>];

const BLOCK_ICONS: Record<TBlockType, LucideIcon> = {
	hero: LayoutTemplate,
	carousel: GalleryHorizontalEnd,
	'card-carousel': GalleryHorizontal,
	gallery: Images,
	milestones: Trophy,
	'latest-posts': Newspaper,
	album: GalleryVerticalEnd,
	downloads: Download,
	separator: SeparatorHorizontal,
	catalog: ShoppingBag,
};

export const SECTION_ICON = PanelsTopLeft;
export const COLUMN_ICON = Columns3;

/** The older kinds of text are not offered any more: Text does all of it */
const RETIRED: TElementType[] = ['heading', 'paragraph', 'rich-text'];
/** A group is made from elements already on the page (Put in a row), not added empty */
const MADE_FROM_ELEMENTS: TElementType[] = ['group'];

export const ELEMENT_TOOLS = ELEMENT_ORDER.filter((type) => !RETIRED.includes(type) && !MADE_FROM_ELEMENTS.includes(type)).map((type) => ({
	id: type,
	label: ELEMENT_LABELS[type],
	icon: elementIcon(type),
	source: { element: type },
}));

export const READY_TOOLS: { id: string; label: string; icon: LucideIcon; source: TDragSource }[] = [
	{ id: 'icon-text', label: READY_LABELS['icon-text'], icon: Smile, source: { ready: 'icon-text' } },
	{ id: 'two-buttons', label: READY_LABELS['two-buttons'], icon: MousePointerClick, source: { ready: 'two-buttons' } },
];

export const BLOCK_TOOLS = (Object.keys(BLOCK_LABELS) as TBlockType[]).map((type) => ({
	id: type,
	label: BLOCK_LABELS[type],
	icon: BLOCK_ICONS[type],
	source: { block: type },
}));

export const QUICK_LAYOUTS = [
	{ label: '1 column', sizes: [12] },
	{ label: '2 columns', sizes: [6, 6] },
	{ label: '8 / 4', sizes: [8, 4] },
	{ label: '3 columns', sizes: [4, 4, 4] },
	{ label: '4 columns', sizes: [3, 3, 3, 3] },
];

export function nodeIcon(node: TNode) {
	if (node.kind === 'column') return COLUMN_ICON;
	if (node.kind === 'element') return node.element.type === 'group' && node.element.content.flow === 'row' ? Columns3 : elementIcon(node.element.type);

	return node.section.block ? BLOCK_ICONS[node.section.block.type] : SECTION_ICON;
}

export function nodeLabel(node: TNode) {
	if (node.kind === 'column') return `Column ${node.index + 1}`;
	if (node.kind === 'element') return node.element.type === 'group' ? (node.element.content.flow === 'row' ? 'Row' : 'Stack') : ELEMENT_LABELS[node.element.type];

	return node.section.block ? BLOCK_LABELS[node.section.block.type] : 'Section';
}
