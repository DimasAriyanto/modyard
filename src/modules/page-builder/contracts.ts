import { z } from 'zod';
import type { TCatalogItem } from '@/contracts/catalog';
import { imageCreditSchema } from '@/contracts/stock-photo';
import type { TPublicForm } from './form-contracts';
import type { TSeoFields } from './site-contracts';
import { CONTENT_LOCALES } from '@/i18n/config';
import { ELEMENT_CONTENT } from './elements/content';
import { items, linkUrl, sourceUrl } from './elements/define';
import { text } from './elements/define';

// ============================================
// PAGE DOCUMENT: section → column → element
// ============================================

/**
 * Addresses the app already uses; a page cannot take them. The old about, privacy-policy and
 * terms-of-service routes are left out: pages take over those addresses once the routes are gone.
 */
export const RESERVED_SLUGS = [
	'api',
	'articles',
	'auth',
	'catalog',
	'contact',
	'downloads',
	'email-verified',
	'forgot-password',
	'galleries',
	'gundala-admin',
	'login',
	'media',
	'posts',
	'preview',
	'register',
	'reset-password',
	'uploads',
];

export { linkUrl, sourceUrl };

const nodeId = z.string().min(1).max(64);

export { IMAGE_SHAPES } from './elements/image/content';

export const ALIGNMENTS = ['left', 'center', 'right'] as const;

export const ELEMENT_SPACES = ['none', 'sm', 'md', 'lg'] as const;
/** `fit` makes the box of an element as small as what it holds, kept to the side it is aligned to. Only the kinds in `FIT_TYPES` take it */
export const ELEMENT_WIDTHS = ['auto', 'fit', 'narrow', 'full'] as const;
export const FIT_TYPES = ['badge', 'button', 'icon', 'heading', 'quote', 'text', 'paragraph', 'rich-text'] as const;
/** Small things that are fit from the start when added; running text keeps the width of its column until told otherwise */
export const FIT_BY_DEFAULT = ['badge', 'button', 'icon', 'heading', 'quote'] as const;
export const TEXT_SIZES = ['sm', 'base', 'lg', 'xl'] as const;
/** Colours of the theme, so a page keeps its look when the theme changes */
export const TEXT_COLORS = ['default', 'muted', 'primary', 'destructive'] as const;
export { ALERT_VARIANTS } from './elements/alert/content';
export { ICON_FILLS, ICON_SHAPES, ICON_SIZES } from './elements/icon/content';
export { SOCIAL_NETWORKS } from './elements/social/content';
export const DEVICES = ['desktop', 'tablet', 'mobile'] as const;

/** Every setting but `align` is optional, so pages saved before they existed stay valid and look the same */
export const elementSettingsSchema = z.object({
	align: z.enum(ALIGNMENTS),
	spaceBefore: z.enum(ELEMENT_SPACES).optional(),
	spaceAfter: z.enum(ELEMENT_SPACES).optional(),
	width: z.enum(ELEMENT_WIDTHS).optional(),
	textSize: z.enum(TEXT_SIZES).optional(),
	color: z.enum(TEXT_COLORS).optional(),
	hideOn: z.array(z.enum(DEVICES)).max(3).optional(),
});

export type TElementSettings = z.infer<typeof elementSettingsSchema>;

const elementBase = {
	id: nodeId,
	settings: elementSettingsSchema,
};

const element = <TType extends string, TShape extends z.ZodRawShape>(type: TType, content: TShape) =>
	z.object({ ...elementBase, type: z.literal(type), content: z.object(content) });

const leafElementSchema = z.discriminatedUnion('type', [
	// All running text: headings, paragraphs, lists and links are marks inside the HTML
	element('text', ELEMENT_CONTENT.text.shape),
	// Older kinds of text, still accepted so saved pages and old API clients keep working. Saving turns them into `text`
	element('heading', ELEMENT_CONTENT.heading.shape),
	element('paragraph', ELEMENT_CONTENT.paragraph.shape),
	element('rich-text', ELEMENT_CONTENT['rich-text'].shape),
	// `shape` is optional so documents saved before it existed stay valid
	element('image', ELEMENT_CONTENT.image.shape),
	element('button', ELEMENT_CONTENT.button.shape),
	element('list', ELEMENT_CONTENT.list.shape),
	element('quote', ELEMENT_CONTENT.quote.shape),
	element('video', ELEMENT_CONTENT.video.shape),
	element('embed', ELEMENT_CONTENT.embed.shape),
	element('accordion', ELEMENT_CONTENT.accordion.shape),
	element('tabs', ELEMENT_CONTENT.tabs.shape),
	element('pricing-table', ELEMENT_CONTENT['pricing-table'].shape),
	element('logo-strip', ELEMENT_CONTENT['logo-strip'].shape),
	// These live in their own folder under `elements/`; the shape of their content is read from there
	element('badge', ELEMENT_CONTENT.badge.shape),
	// A Lucide icon by name. Size, shape and fill are optional so the first choice is what an unset value means
	element('icon', ELEMENT_CONTENT.icon.shape),
	// Links to profiles. Size, shape and fill are the icon's, and optional for the same reason
	element('social', ELEMENT_CONTENT.social.shape),
	element('counter', ELEMENT_CONTENT.counter.shape),
	element('alert', ELEMENT_CONTENT.alert.shape),
	element('progress', ELEMENT_CONTENT.progress.shape),
	element('preformatted', ELEMENT_CONTENT.preformatted.shape),
	element('table', ELEMENT_CONTENT.table.shape),
	element('info-grid', ELEMENT_CONTENT['info-grid'].shape),
	element('card-grid', ELEMENT_CONTENT['card-grid'].shape),
	element('pipeline', ELEMENT_CONTENT.pipeline.shape),
	element('testimonials', ELEMENT_CONTENT.testimonials.shape),
	element('image-collage', ELEMENT_CONTENT['image-collage'].shape),
	element('table-of-contents', ELEMENT_CONTENT['table-of-contents'].shape),
	// Kept on the Forms screen; an empty ID means nothing is chosen yet
	element('form', ELEMENT_CONTENT.form.shape),
]);

/** Where the elements of a row sit when they are not equally tall: at the top, in the middle, at the bottom, or stretched to the tallest */
export const ITEM_ALIGNS = ['top', 'center', 'bottom', 'stretch'] as const;

/** How the elements of a column are laid out: one under the other, or side by side and wrapping */
export const COLUMN_FLOWS = ['stack', 'row'] as const;
/** The gap between elements of a row, from none to huge. `between` and `around` spread a row over the width instead of packing it to a side */
export const COLUMN_SPACINGS = ['none', 'xs', 'sm', 'md', 'lg', 'xl'] as const;
export const COLUMN_JUSTIFIES = ['left', 'center', 'right', 'between', 'around'] as const;

/** How elements are laid out. A tablet or a mobile may set its own; what it leaves out it takes from the larger screen */
export const flowFieldsSchema = z.object({
	flow: z.enum(COLUMN_FLOWS).optional(),
	spacing: z.enum(COLUMN_SPACINGS).optional(),
	justify: z.enum(COLUMN_JUSTIFIES).optional(),
	itemsAlign: z.enum(ITEM_ALIGNS).optional(),
	/** `false` keeps a row on one line, however narrow; unset it wraps onto the next line */
	wrap: z.boolean().optional(),
});
export type TFlowFields = z.infer<typeof flowFieldsSchema>;

/** A group lays its elements out like a column does: a Stack puts them one under the other, a Row side by side */
export const GROUP_FLOWS = ['stack', 'row'] as const;
export const GROUP_SPACINGS = COLUMN_SPACINGS;
export const GROUP_JUSTIFIES = COLUMN_JUSTIFIES;
/** Groups may hold groups, but only this deep, so a page cannot turn into a maze */
export const GROUP_MAX_DEPTH = 2;
export const GROUP_MAX_ELEMENTS = 20;

export type TLeafElement = z.infer<typeof leafElementSchema>;
export type TGroupElement = {
	id: string;
	type: 'group';
	settings: TElementSettings;
	content: {
		flow: (typeof GROUP_FLOWS)[number];
		spacing?: (typeof GROUP_SPACINGS)[number];
		justify?: (typeof GROUP_JUSTIFIES)[number];
		itemsAlign?: (typeof ITEM_ALIGNS)[number];
		wrap?: boolean;
		tablet?: TFlowFields;
		mobile?: TFlowFields;
		elements: TPageElement[];
	};
};
export type TPageElement = TLeafElement | TGroupElement;
export type TElementType = TPageElement['type'];

const groupElementSchema: z.ZodType<TGroupElement> = z.object({
	...elementBase,
	type: z.literal('group'),
	content: z.object({
		flow: z.enum(GROUP_FLOWS),
		spacing: z.enum(GROUP_SPACINGS).optional(),
		justify: z.enum(GROUP_JUSTIFIES).optional(),
		itemsAlign: z.enum(ITEM_ALIGNS).optional(),
		wrap: z.boolean().optional(),
		tablet: flowFieldsSchema.optional(),
		mobile: flowFieldsSchema.optional(),
		elements: z.array(z.lazy(() => pageElementSchema)).max(GROUP_MAX_ELEMENTS),
	}),
});

export const pageElementSchema: z.ZodType<TPageElement> = z.union([leafElementSchema, groupElementSchema]);

/** The elements and, inside groups, the elements they hold, in page order */
export function flattenElements(elements: TPageElement[]): TPageElement[] {
	return elements.flatMap((element) => (element.type === 'group' ? [element, ...flattenElements(element.content.elements)] : [element]));
}

/** The same elements with `change` applied to each, those inside groups too */
export function mapElements(elements: TPageElement[], change: (element: TPageElement) => TPageElement): TPageElement[] {
	return elements.map((element) => change(element.type === 'group' ? { ...element, content: { ...element.content, elements: mapElements(element.content.elements, change) } } : element));
}

/** How many groups sit inside each other along the deepest path of these elements */
export function groupDepth(elements: TPageElement[]): number {
	return elements.reduce((deepest, element) => Math.max(deepest, element.type === 'group' ? 1 + groupDepth(element.content.elements) : 0), 0);
}

/** The picture behind a section or a column: which part stays in view, and the wash over it */
export const IMAGE_FOCUS = ['center', 'top', 'bottom', 'left', 'right'] as const;
export const IMAGE_OVERLAYS = ['none', 'light', 'medium', 'strong', 'bright'] as const;
export type TImageFocus = (typeof IMAGE_FOCUS)[number];
export type TImageOverlay = (typeof IMAGE_OVERLAYS)[number];

/** Rows a column takes in a Grid section */
export const COLUMN_ROWS = [1, 2, 3, 4, 5, 6] as const;
export const COLUMN_HEIGHTS = ['auto', 'sm', 'md', 'lg'] as const;
export const COLUMN_BACKGROUNDS = ['none', 'muted', 'card', 'primary', 'dark'] as const;
export const COLUMN_BORDERS = ['none', 'thin', 'thick'] as const;
export const COLUMN_RADII = ['none', 'md', 'lg', 'xl', 'leaf-a', 'leaf-b', 'arch', 'pill'] as const;
export const COLUMN_SHADOWS = ['none', 'sm', 'md', 'lg'] as const;
export const COLUMN_PADDINGS = ['none', 'sm', 'md', 'lg'] as const;
export const COLUMN_ALIGNS = ['top', 'center', 'bottom'] as const;
export const ANIMATIONS = ['none', 'fade', 'up', 'left', 'right', 'zoom'] as const;

/** The box around a column's content. All optional: a column saved before these existed looks as it did */
export const columnSettingsSchema = z.object({
	background: z.enum(COLUMN_BACKGROUNDS).optional(),
	border: z.enum(COLUMN_BORDERS).optional(),
	radius: z.enum(COLUMN_RADII).optional(),
	shadow: z.enum(COLUMN_SHADOWS).optional(),
	padding: z.enum(COLUMN_PADDINGS).optional(),
	align: z.enum(COLUMN_ALIGNS).optional(),
	/** `row` puts the elements side by side; `spacing` and `justify` are only read then */
	flow: z.enum(COLUMN_FLOWS).optional(),
	spacing: z.enum(COLUMN_SPACINGS).optional(),
	justify: z.enum(COLUMN_JUSTIFIES).optional(),
	itemsAlign: z.enum(ITEM_ALIGNS).optional(),
	wrap: z.boolean().optional(),
	/** The same five, for tablet and for mobile; the five above are for desktop */
	tablet: flowFieldsSchema.optional(),
	mobile: flowFieldsSchema.optional(),
	image: sourceUrl.optional(),
	/** Who took the picture, when it came from a stock photo service; shown as a small credit on the page */
	imageCredit: imageCreditSchema.optional(),
	focus: z.enum(IMAGE_FOCUS).optional(),
	overlay: z.enum(IMAGE_OVERLAYS).optional(),
	minHeight: z.enum(COLUMN_HEIGHTS).optional(),
	/** Height in rows; only a Grid section reads it */
	rows: z.number().int().min(1).max(6).optional(),
	animation: z.enum(ANIMATIONS).optional(),
	hideOn: z.array(z.enum(DEVICES)).max(3).optional(),
});

export type TColumnSettings = z.infer<typeof columnSettingsSchema>;

/** Share of a 12 column row */
const width = z.number().int().min(1).max(12);

export const pageColumnSchema = z.object({
	id: nodeId,
	width: z.object({ desktop: width, tablet: width, mobile: width }),
	settings: columnSettingsSchema.optional(),
	elements: z.array(pageElementSchema).max(50),
}).refine((column) => groupDepth(column.elements) <= GROUP_MAX_DEPTH, { message: `Groups can be nested ${GROUP_MAX_DEPTH} deep at most`, path: ['elements'] });

export type TPageColumn = z.infer<typeof pageColumnSchema>;

// ---------- blocks: sections that lay themselves out, instead of holding columns ----------

const block = <TType extends string, TShape extends z.ZodRawShape>(type: TType, shape: TShape) =>
	z.object({ type: z.literal(type), ...shape });

const height = z.number().int().min(200).max(900);


export const POST_VARIANTS = ['grid', 'featured', 'list'] as const;
export const POST_SORTS = ['newest', 'oldest', 'title'] as const;
/** The most posts one page of a listing may hold */
export const MAX_POSTS_PER_PAGE = 24;
/** Cards in a grid, rows with a picture, or short rows with only the title */
export const POST_LIST_VIEWS = ['grid', 'cards', 'compact'] as const;
export const GALLERY_GAPS = ['sm', 'md', 'lg'] as const;
export const SLIDE_POSITIONS = ['center', 'left', 'right', 'bottom'] as const;
export const SLIDE_TEXT_ORDERS = ['subtitle-first', 'title-first'] as const;
export const DOWNLOAD_LAYOUTS = ['list', 'grid'] as const;
/** The most pictures a gallery or album can be cut to */
export const MAX_GALLERY_LIMIT = 60;

/** How the posts of a block are drawn, shared by the blocks that list posts */
const postLook = {
	/** Cards in a grid, the first post large above the others, or rows with a small picture */
	variant: z.enum(POST_VARIANTS).optional(),
	/** What each post shows; everything is shown when unset */
	showCategory: z.boolean().optional(),
	showDate: z.boolean().optional(),
	showCover: z.boolean().optional(),
	showSummary: z.boolean().optional(),
};

export const pageBlockSchema = z.discriminatedUnion('type', [
	block('separator', { label: text(200), line: z.enum(['solid', 'dashed', 'dotted']), align: z.enum(ALIGNMENTS) }),
	block('hero', {
		layout: z.enum(['center', 'split', 'overlay']),
		minHeight: height,
		eyebrow: text(150),
		heading: text(300),
		highlight: text(150),
		description: text(2000),
		primaryLabel: text(100),
		primaryUrl: linkUrl,
		secondaryLabel: text(100),
		secondaryUrl: linkUrl,
		imageUrl: sourceUrl,
		imageAlt: text(300),
	}),
	block('carousel', {
		minHeight: height,
		/** Seconds per slide, 0 to leave it still */
		autoplay: z.number().int().min(0).max(60),
		showArrows: z.boolean(),
		showDots: z.boolean(),
		/** Where the words sit on the slide; the middle when unset */
		contentPosition: z.enum(SLIDE_POSITIONS).optional(),
		/** Whether the small text comes above the title or under it */
		textOrder: z.enum(SLIDE_TEXT_ORDERS).optional(),
		items: items(
			{
				imageUrl: sourceUrl,
				imageAlt: text(300),
				subtitle: text(150),
				title: text(300),
				text: text(2000),
				linkLabel: text(100),
				linkUrl,
				/** A second, quieter button beside the first */
				secondaryLabel: text(100).optional(),
				secondaryUrl: linkUrl.optional(),
			},
			20,
		),
	}),
	block('card-carousel', {
		heading: text(300),
		perView: z.number().int().min(1).max(4),
		/** Seconds before the cards move on by themselves, 0 to leave them still */
		autoplay: z.number().int().min(0).max(60).optional(),
		/** Goes from the last card back to the first instead of stopping */
		loop: z.boolean().optional(),
		/** Shown unless turned off */
		showArrows: z.boolean().optional(),
		/** The row of dots under the cards, one for each place the carousel can stop at */
		showDots: z.boolean().optional(),
		/** Room between the cards; `md` when unset, as before */
		gap: z.enum(GALLERY_GAPS).optional(),
		items: items({ imageUrl: sourceUrl, title: text(300), text: text(2000), linkUrl, linkLabel: text(100) }, 30),
	}),
	block('gallery', {
		heading: text(300),
		layout: z.enum(['grid', 'featured', 'masonry']),
		columns: z.number().int().min(2).max(6),
		aspect: z.enum(['square', 'landscape', 'portrait', 'original']),
		showCaptions: z.boolean(),
		lightbox: z.boolean(),
		/** Room between the pictures; `md` when unset, as before */
		gap: z.enum(GALLERY_GAPS).optional(),
		/** Shows only the first pictures; the others stay in the document */
		limit: z.number().int().min(1).max(MAX_GALLERY_LIMIT).optional(),
		/** The longer text of each picture, under its caption */
		showDescriptions: z.boolean().optional(),
		items: items({ url: sourceUrl, alt: text(300), caption: text(300), description: text(500).optional() }, 60),
	}),
	// These three show content kept elsewhere; an empty ID means nothing is chosen yet
	block('latest-posts', {
		heading: text(200),
		category_id: text(40),
		limit: z.number().int().min(1).max(12),
		columns: z.number().int().min(2).max(4),
		...postLook,
		/** A link under the posts to where all of them are; nothing is shown without a label */
		moreLabel: text(100).optional(),
		moreUrl: linkUrl.optional(),
	}),
	block('album', {
		heading: text(200),
		album_id: text(40),
		columns: z.number().int().min(2).max(4),
		lightbox: z.boolean(),
		gap: z.enum(GALLERY_GAPS).optional(),
		limit: z.number().int().min(1).max(MAX_GALLERY_LIMIT).optional(),
	}),
	block('downloads', {
		heading: text(200),
		collection_id: text(40),
		/** Rows, or boxes side by side */
		layout: z.enum(DOWNLOAD_LAYOUTS).optional(),
		/** The words of the button; "Download" when blank */
		buttonLabel: text(60).optional(),
		/** Shown unless turned off */
		showSize: z.boolean().optional(),
		/** The kind of file, such as PDF; hidden unless turned on */
		showType: z.boolean().optional(),
	}),
	// The posts of the same category as the post that shows it; nothing on a page that is not a post
	block('related-posts', { heading: text(200), limit: z.number().int().min(1).max(6), columns: z.number().int().min(2).max(4), ...postLook }),
	// Every published post, a few at a time, which a visitor can search, filter by category and sort
	block('post-list', {
		heading: text(200),
		perPage: z.number().int().min(3).max(MAX_POSTS_PER_PAGE),
		view: z.enum(POST_LIST_VIEWS).optional(),
		columns: z.number().int().min(2).max(4),
		/** The search box and the category filter are shown unless turned off, the sort choice only when turned on */
		showSearch: z.boolean().optional(),
		showCategories: z.boolean().optional(),
		showSort: z.boolean().optional(),
	}),
	// A box that searches the words of every published page and post; what was typed is kept in the address
	block('search', {
		heading: text(200),
		perPage: z.number().int().min(3).max(20),
		placeholder: text(100).optional(),
	}),
	// Items another module offers, such as products; only the chosen ones are shown
	block('catalog', {
		heading: text(200),
		source: text(40),
		item_ids: z.array(z.string().max(40)).max(24),
		columns: z.number().int().min(2).max(4),
		showPrice: z.boolean(),
		/** Cards open the item's own page */
		detail: z.boolean().default(false),
		buttonLabel: text(100),
		buttonUrl: linkUrl,
	}),
	block('milestones', {
		heading: text(300),
		variant: z.enum(['timeline', 'cards']),
		items: items({ period: text(100), title: text(300), text: text(2000) }),
	}),
]);

export type TPageBlock = z.infer<typeof pageBlockSchema>;
export type TBlockType = TPageBlock['type'];

/** The shapes a section's edge can take. Drawn in `dividers.ts` */
export const DIVIDER_SHAPES = ['wave', 'double-wave', 'tilt', 'arch', 'bowl', 'triangle', 'zigzag', 'clouds', 'steps'] as const;
export const DIVIDER_HEIGHTS = ['sm', 'md', 'lg'] as const;

/** A shape along the top or bottom edge of a section, in the colour of the section next to it */
export const dividerSchema = z.object({
	shape: z.enum(DIVIDER_SHAPES),
	height: z.enum(DIVIDER_HEIGHTS).optional(),
	/** Mirrored left to right */
	flip: z.boolean().optional(),
});
export type TDivider = z.infer<typeof dividerSchema>;

export const SECTION_BACKGROUNDS = ['none', 'muted', 'primary', 'dark'] as const;
export const SECTION_PADDINGS = ['none', 'sm', 'md', 'lg'] as const;
/** `narrow` is a column of text, for long reading such as an article or a legal page */
export const SECTION_WIDTHS = ['contained', 'narrow', 'full'] as const;
export const SECTION_OVERLAYS = IMAGE_OVERLAYS;
export const SECTION_HEIGHTS = ['auto', 'md', 'lg', 'screen'] as const;
export const SECTION_BORDERS = ['none', 'thin', 'thick'] as const;
/** Where the content sits in a taller section. `stretch` makes the row of columns as tall as the section, so every column fills it */
export const SECTION_ALIGNS = ['top', 'center', 'bottom', 'stretch'] as const;
/** Columns share a 12 column row; a grid also gives them a height in rows, so they can make a mosaic */
export const SECTION_LAYOUTS = ['columns', 'grid'] as const;
export const GRID_ROW_HEIGHTS = ['sm', 'md', 'lg'] as const;
export const GRID_GAPS = ['none', 'sm', 'md', 'lg'] as const;
export const MAX_COLUMNS = 6;
export const MAX_GRID_COLUMNS = 12;

/** How many columns a section may hold: more in a grid */
export const maxColumns = (section: { settings: { layout?: (typeof SECTION_LAYOUTS)[number] } }) => (section.settings.layout === 'grid' ? MAX_GRID_COLUMNS : MAX_COLUMNS);

export const pageSectionSchema = z
	.object({
		id: nodeId,
		settings: z.object({
			background: z.enum(SECTION_BACKGROUNDS),
			padding: z.enum(SECTION_PADDINGS),
			width: z.enum(SECTION_WIDTHS),
			// Everything below is optional, so sections saved before it existed stay valid and look the same
			image: sourceUrl.optional(),
			imageCredit: imageCreditSchema.optional(),
			overlay: z.enum(SECTION_OVERLAYS).optional(),
			focus: z.enum(IMAGE_FOCUS).optional(),
			minHeight: z.enum(SECTION_HEIGHTS).optional(),
			align: z.enum(SECTION_ALIGNS).optional(),
			borderTop: z.enum(SECTION_BORDERS).optional(),
			borderBottom: z.enum(SECTION_BORDERS).optional(),
			dividerTop: dividerSchema.optional(),
			dividerBottom: dividerSchema.optional(),
			animation: z.enum(ANIMATIONS).optional(),
			hideOn: z.array(z.enum(DEVICES)).max(3).optional(),
			layout: z.enum(SECTION_LAYOUTS).optional(),
			rowHeight: z.enum(GRID_ROW_HEIGHTS).optional(),
			gap: z.enum(GRID_GAPS).optional(),
		}),
		/** Present on a block section, which then has no columns */
		block: pageBlockSchema.optional(),
		columns: z.array(pageColumnSchema).max(MAX_GRID_COLUMNS),
	})
	.refine((section) => (section.block ? section.columns.length === 0 : section.columns.length > 0), {
		message: 'A section holds either columns or a block',
		path: ['columns'],
	})
	.refine((section) => section.columns.length <= maxColumns(section), {
		message: 'Only a grid holds more than 6 columns',
		path: ['columns'],
	});

export type TPageSection = z.infer<typeof pageSectionSchema>;

export const pageDocumentSchema = z
	.object({ sections: z.array(pageSectionSchema).max(50) })
	.refine((document) => {
		const ids = document.sections.flatMap((section) => [
			section.id,
			...section.columns.flatMap((column) => [column.id, ...column.elements.map((item) => item.id)]),
		]);

		return new Set(ids).size === ids.length;
	}, 'Every section, column and element needs its own ID')
	// The search, the filter and the page of a list are kept in the address, which a second list would share
	.refine((document) => document.sections.filter((section) => section.block?.type === 'post-list').length <= 1, 'A page can hold only one post list')
	// The search box keeps what was typed in the same place of the address as the post list does
	.refine((document) => document.sections.filter((section) => section.block?.type === 'search').length <= 1, 'A page can hold only one search box')
	.refine((document) => !(document.sections.some((section) => section.block?.type === 'search') && document.sections.some((section) => section.block?.type === 'post-list')), 'A page cannot hold a search box and a post list together');

export type TPageDocument = z.infer<typeof pageDocumentSchema>;

// ============================================
// REQUEST SCHEMAS
// ============================================

export const baseSlugSchema = z
	.string()
	.trim()
	.max(120)
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');

/** Pages live at the top of the site, so they cannot take an address the app uses itself */
export const slugSchema = baseSlugSchema.refine((value) => !RESERVED_SLUGS.includes(value), 'This address is already used by the app');

const pageFields = {
	title: z.string().trim().min(1, 'Title is required').max(200),
	/** Left blank, it is made from the title */
	slug: z.union([z.literal(''), slugSchema]).optional(),
	locale: z.enum(CONTENT_LOCALES),
	is_home: z.boolean(),
	seo_description: z.string().trim().max(300).nullable().optional(),
};

/** A new page may start from a document, such as a template's; without one it is empty */
export const createPageSchema = z.object({ ...pageFields, document: pageDocumentSchema.optional() });
export type TCreatePageRequest = z.infer<typeof createPageSchema>;

/** `create_redirect` leaves a redirect from the old address when the address changes; it is on unless said otherwise */
export const updatePageSchema = z.object({ ...pageFields, create_redirect: z.boolean() }).partial();
export type TUpdatePageRequest = z.infer<typeof updatePageSchema>;

/** `revision` is the one the editor loaded, so two editors cannot overwrite each other */
export const savePageDocumentSchema = z.object({
	revision: z.number().int().min(1),
	document: pageDocumentSchema,
});
export type TSavePageDocumentRequest = z.infer<typeof savePageDocumentSchema>;

export const publicPageQuerySchema = z.object({ locale: z.enum(CONTENT_LOCALES).optional() });

/** Starts the version of a page or post in another language, as a copy */
export const createTranslationSchema = z.object({ locale: z.enum(CONTENT_LOCALES) });
export type TCreateTranslationRequest = z.infer<typeof createTranslationSchema>;

// ============================================
// POSTS, CATEGORIES, COLLECTIONS, MEDIA
// ============================================

export const CONTENT_STATUSES = ['draft', 'published', 'archived'] as const;
export type TContentStatus = (typeof CONTENT_STATUSES)[number];

/** Left blank, it is made from the title */
const optionalSlug = z.union([z.literal(''), baseSlugSchema]).optional();
const optionalId = z.string().uuid().nullable().optional();

const postFields = {
	title: z.string().trim().min(1, 'Title is required').max(200),
	slug: optionalSlug,
	locale: z.enum(CONTENT_LOCALES),
	category_id: z.string().uuid('Choose a category'),
	seo_description: z.string().trim().min(1, 'Description is required').max(180),
	cover_url: sourceUrl.nullable().optional(),
	/** In the future, the post stays hidden until then */
	published_at: z.string().datetime({ offset: true }).nullable().optional(),
};

export const createPostSchema = z.object(postFields);
export type TCreatePostRequest = z.infer<typeof createPostSchema>;

export const updatePostSchema = z.object({ ...postFields, status: z.enum(CONTENT_STATUSES), create_redirect: z.boolean() }).partial();
export type TUpdatePostRequest = z.infer<typeof updatePostSchema>;

const categoryFields = {
	name: z.string().trim().min(1, 'Name is required').max(180),
	slug: optionalSlug,
	locale: z.enum(CONTENT_LOCALES),
	parent_id: optionalId,
	description: z.string().trim().max(500).nullable().optional(),
	is_active: z.boolean(),
};

export const createCategorySchema = z.object({
	...categoryFields,
	/** The category this one is the other language of */
	translation_of: z.string().uuid().optional(),
});
export type TCreateCategoryRequest = z.infer<typeof createCategorySchema>;
export const updateCategorySchema = z.object(categoryFields).partial();
export type TUpdateCategoryRequest = z.infer<typeof updateCategorySchema>;

export type TCategory = {
	id: string;
	locale: string;
	/** Shared by the versions of one category in different languages */
	translation_group: string;
	parent_id: string | null;
	name: string;
	slug: string;
	description: string | null;
	is_active: boolean;
	post_count: number;
};

export const collectionItemSchema = z.object({
	url: sourceUrl.refine((value) => value !== '', 'A file is required'),
	name: text(255),
	caption: text(500),
	mime_type: text(120),
	size: z.number().int().nonnegative(),
});
export type TCollectionItem = z.infer<typeof collectionItemSchema>;

const collectionFields = {
	title: z.string().trim().min(1, 'Title is required').max(220),
	slug: optionalSlug,
	locale: z.enum(CONTENT_LOCALES),
	subtitle: z.string().trim().max(220).nullable().optional(),
	description: z.string().trim().max(5000).nullable().optional(),
	activity_date: z.union([z.literal(''), z.string().date()]).nullable().optional(),
	location: z.string().trim().max(220).nullable().optional(),
	status: z.enum(CONTENT_STATUSES),
	items: z.array(collectionItemSchema).max(200),
};

export const createCollectionSchema = z.object({
	...collectionFields,
	/** The collection this one is the other language of */
	translation_of: z.string().uuid().optional(),
});
export type TCreateCollectionRequest = z.infer<typeof createCollectionSchema>;
export const updateCollectionSchema = z.object(collectionFields).partial();
export type TUpdateCollectionRequest = z.infer<typeof updateCollectionSchema>;

export type TCollectionEntry = {
	id: string;
	locale: string;
	title: string;
	slug: string;
	subtitle: string | null;
	description: string | null;
	activity_date: string | null;
	location: string | null;
	status: TContentStatus;
	items: TCollectionItem[];
	updated_at: string;
};

/** A collection in the list: one of its languages, with all of them */
export type TCollection = TCollectionEntry & { translations: TCollectionEntry[] };

// ---------- blocks that show other content ----------

export type TPostCard = {
	title: string;
	slug: string;
	/** Where it lives, in its own language */
	path: string;
	locale: string;
	seo_description: string | null;
	cover_url: string | null;
	published_at: string | null;
	category: { name: string; slug: string } | null;
};

export type TPublicCollection = Omit<TCollectionEntry, 'status' | 'updated_at'>;

/** A collection of its own page, which knows its address and the other languages it is shown in */
export type TPublicCollectionPage = TPublicCollection & { path: string; alternates: TAddress[] };

/** What each such block of a document shows, by section ID */
/** Keyed by the ID of the block's section, or of the form element */
/** The first page of a post list, with what its filter offers */
export type TPostList = { posts: TPostCard[]; total: number; pages: number; locale: string; categories: { name: string; slug: string }[] };

export type TBlockData = Record<string, { posts: TPostCard[] } | { listing: TPostList } | { collection: TPublicCollection } | { form: TPublicForm } | { items: TCatalogItem[] }>;

export const blockDataSchema = z.object({ locale: z.enum(CONTENT_LOCALES), document: pageDocumentSchema });
export type TBlockDataRequest = z.infer<typeof blockDataSchema>;

export const publicListQuerySchema = z.object({
	locale: z.enum(CONTENT_LOCALES).optional(),
	category: z.string().max(200).optional(),
	page: z.coerce.number().int().min(1).optional(),
	/** Words looked for in the title and the summary */
	search: z.string().trim().max(100).optional(),
	sort: z.enum(POST_SORTS).optional(),
	per_page: z.coerce.number().int().min(1).max(MAX_POSTS_PER_PAGE).optional(),
});

// ============================================
// RESPONSE TYPES
// ============================================

export type TPageStatus = TContentStatus;
export type TEntryType = 'page' | 'post';

/** The pages the website itself needs, each with a fixed role and one version per language */
export const SYSTEM_PAGE_ROLES = ['not-found'] as const;
export type TSystemPageRole = (typeof SYSTEM_PAGE_ROLES)[number];

/** One language of a system page, as the admin lists it */
export type TSystemPage = { id: string; role: string | null; locale: string; title: string; status: TPageStatus; updated_at: string };

/** One language of a page or post */
export type TPageEntry = {
	id: string;
	type: TEntryType;
	category_id: string | null;
	category_name?: string | null;
	cover_url: string | null;
	locale: string;
	title: string;
	slug: string;
	is_home: boolean;
	status: TPageStatus;
	seo_description: string | null;
	published_at: string | null;
	updated_at: string;
};

export type TPageSummary = TPageEntry & {
	/** Every language of it, this one included */
	translations: TPageEntry[];
};

export type TPage = TPageSummary & {
	document: TPageDocument;
	revision: number;
	/** The draft differs from what visitors see */
	has_unpublished_changes: boolean;
};

/** Where a content lives in one of its languages */
export type TAddress = { locale: string; path: string };

export type TSearchResult = { title: string; kind: 'page' | 'post'; path: string; snippet: string; locale: string };
export type TSearchListing = { results: TSearchResult[]; total: number; pages: number };

export type TPublicPage = {
	title: string;
	/** Its own address, in its own language */
	path: string;
	/** Every language it is shown in, this one included */
	alternates: TAddress[];
	slug: string;
	locale: string;
	is_home: boolean;
	seo_description: string | null;
	published_at: string | null;
	document: TPageDocument;
	blocks: TBlockData;
	/** `null` when nothing was set on the SEO page */
	seo: TSeoFields | null;
};

export type TPublicPost = TPublicPage &
	Pick<TPostCard, 'cover_url' | 'category'> & {
		/** When the version visitors see was published */
		updated_at: string;
		related: TPostCard[];
	};
