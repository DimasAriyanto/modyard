/** Navigation menus, SEO entries, theme and the extra website information. Isomorphic */
import { z } from 'zod';
import { CONTENT_LOCALES } from '@/i18n/config';
import { DEFAULT_SITE_FONT, SITE_FONT_KEYS } from '@/libs/site-fonts';
import { linkUrl, sourceUrl } from './contracts';

const optionalText = (max: number) => z.string().trim().max(max);

// ---------- menus ----------

/** Where a menu group shows up on the public site */
export const MENU_PLACEMENTS = ['header-main', 'header-secondary', 'footer-main', 'footer-secondary'] as const;
export type TMenuPlacement = (typeof MENU_PLACEMENTS)[number];

export const MENU_LINK_TYPES = ['heading', 'page', 'post', 'category', 'custom'] as const;
export type TMenuLinkType = (typeof MENU_LINK_TYPES)[number];

export const MENU_MAX_DEPTH = 3;
export const MENU_MAX_ITEMS = 100;

export type TMenuItem = {
	id: string;
	title: string;
	description: string;
	link_type: TMenuLinkType;
	/** The page, post or category pointed at */
	target_id: string | null;
	/** For custom links */
	url: string;
	new_tab: boolean;
	submenu: 'dropdown' | 'mega';
	visible: boolean;
	children: TMenuItem[];
};

export const menuItemSchema: z.ZodType<TMenuItem> = z.lazy(() =>
	z
		.object({
			id: z.string().min(1).max(64),
			title: z.string().trim().min(1, 'Every menu item needs a title').max(180),
			description: optionalText(300),
			link_type: z.enum(MENU_LINK_TYPES),
			target_id: z.string().uuid().nullable(),
			url: linkUrl,
			new_tab: z.boolean(),
			submenu: z.enum(['dropdown', 'mega']),
			visible: z.boolean(),
			children: z.array(menuItemSchema).max(50),
		})
		.refine((item) => !['page', 'post', 'category'].includes(item.link_type) || !!item.target_id, 'Choose what the item links to'),
);

const measure = (items: TMenuItem[]): { count: number; depth: number } =>
	items.reduce(
		(total, item) => {
			const inner = measure(item.children);
			return { count: total.count + 1 + inner.count, depth: Math.max(total.depth, 1 + inner.depth) };
		},
		{ count: 0, depth: 0 },
	);

export const menuItemsSchema = z
	.array(menuItemSchema)
	.max(MENU_MAX_ITEMS)
	.refine((items) => measure(items).depth <= MENU_MAX_DEPTH, `Menus go at most ${MENU_MAX_DEPTH} levels deep`)
	.refine((items) => measure(items).count <= MENU_MAX_ITEMS, `A menu holds at most ${MENU_MAX_ITEMS} items`);

const groupFields = {
	title: z.string().trim().min(1, 'Name is required').max(160),
	locale: z.enum(CONTENT_LOCALES),
	placement: z.enum(MENU_PLACEMENTS),
	description: optionalText(500),
	is_active: z.boolean(),
};

export const createMenuGroupSchema = z.object(groupFields);
export type TCreateMenuGroupRequest = z.infer<typeof createMenuGroupSchema>;
export const updateMenuGroupSchema = z.object(groupFields).partial();
export type TUpdateMenuGroupRequest = z.infer<typeof updateMenuGroupSchema>;

export const translateMenuGroupSchema = z.object({ locale: z.enum(CONTENT_LOCALES) });
export type TTranslateMenuGroupRequest = z.infer<typeof translateMenuGroupSchema>;

export const saveMenuItemsSchema = z.object({ revision: z.number().int().min(1), items: menuItemsSchema });
export type TSaveMenuItemsRequest = z.infer<typeof saveMenuItemsSchema>;

export type TMenuGroup = {
	id: string;
	locale: string;
	placement: string;
	title: string;
	description: string | null;
	is_active: boolean;
	items: TMenuItem[];
	revision: number;
	updated_at: string;
};

/**
 * What is wrong with the target of a menu item. `missing`: the page, post or category was deleted. `hidden`: it exists but
 * is not public (a draft, archived or inactive), so the website leaves the item out. An item with no problem is not listed
 */
export type TMenuProblem = 'missing' | 'hidden';
export type TMenuProblems = Record<string, TMenuProblem>;

export type TMenuReference = { id: string; title: string; url: string };
export const menuReferenceQuerySchema = z.object({ type: z.enum(['page', 'post', 'category']), locale: z.enum(CONTENT_LOCALES) });

// ---------- SEO ----------

export const SEO_TARGET_TYPES = ['global', 'page', 'post'] as const;
export type TSeoTargetType = (typeof SEO_TARGET_TYPES)[number];

export const seoFieldsSchema = z.object({
	meta_title: optionalText(70),
	meta_description: optionalText(200),
	keywords: optionalText(300),
	canonical_url: sourceUrl,
	og_title: optionalText(100),
	og_description: optionalText(200),
	twitter_title: optionalText(100),
	twitter_description: optionalText(200),
	indexable: z.boolean(),
	followable: z.boolean(),
});
export type TSeoFields = z.infer<typeof seoFieldsSchema>;

export const saveSeoSchema = seoFieldsSchema
	.extend({ locale: z.enum(CONTENT_LOCALES), target_type: z.enum(SEO_TARGET_TYPES), target_id: z.string().uuid().nullable() })
	.refine((value) => (value.target_type === 'global') === !value.target_id, 'Choose what these settings are for');
export type TSaveSeoRequest = z.infer<typeof saveSeoSchema>;

export type TSeoEntry = TSeoFields & {
	id: string;
	locale: string;
	target_type: TSeoTargetType;
	target_id: string | null;
	target_title: string;
	updated_at: string;
};

// ---------- theme ----------

/** Versions of a text in the languages besides the default one, which the main field holds */
const translations = (max: number) => z.partialRecord(z.enum(CONTENT_LOCALES), optionalText(max)).default({});

const color = z.union([z.literal(''), z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a color such as #171717')]);

/** The look of the whole public site. Named steps, so a theme keeps its character; `normal` and `rounded` are how the site looks until it is changed */
export const BUTTON_SHAPES = ['square', 'rounded', 'pill'] as const;
export const SITE_SPACINGS = ['compact', 'normal', 'airy'] as const;

export const HEADER_LAYOUTS = ['classic', 'stacked', 'centered', 'actions'] as const;
export const FOOTER_LAYOUTS = ['columns', 'compact', 'centered'] as const;
export const BUTTON_VARIANTS = ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const;
export const BUTTON_SIZES = ['default', 'xs', 'sm', 'lg', 'icon', 'icon-xs', 'icon-sm', 'icon-lg'] as const;
export const HEADER_BUTTON_LIMIT = 2;

export const themeSchema = z.object({
	// The fifth color, primary, is the one of the application settings
	colors: z.object({ accent: color, background: color, foreground: color, muted: color }),
	// Added later, so a theme saved before them still reads: it takes their defaults
	font: z.enum(SITE_FONT_KEYS).default(DEFAULT_SITE_FONT),
	buttonShape: z.enum(BUTTON_SHAPES).default('rounded'),
	spacing: z.enum(SITE_SPACINGS).default('normal'),
	headerLayout: z.enum(HEADER_LAYOUTS),
	footerLayout: z.enum(FOOTER_LAYOUTS),
	megaMenu: z.boolean(),
	stickyHeader: z.boolean(),
	headerButtons: z
		.array(
			z.object({
				id: z.string().min(1).max(64),
				label: z.string().trim().min(1, 'Every button needs a label').max(40),
				labels: translations(40),
				url: linkUrl,
				newTab: z.boolean(),
				variant: z.enum(BUTTON_VARIANTS),
				size: z.enum(BUTTON_SIZES),
				// Name of a lucide icon; themes saved before this have none
				icon: z.string().max(64).default(''),
			}),
		)
		.max(HEADER_BUTTON_LIMIT),
	footerMenuColumns: z.number().int().min(1).max(4),
	showFooterMenu: z.boolean(),
	showFooterMap: z.boolean(),
	showSocialLinks: z.boolean(),
	showCopyright: z.boolean(),
	// Themes saved before this have no trail
	showBreadcrumb: z.boolean().default(false),
	copyrightText: optionalText(200),
	copyrightTranslations: translations(200),
});
export type TTheme = z.infer<typeof themeSchema>;

/** Matches how the site looks before anyone touches the theme */
export const DEFAULT_THEME: TTheme = {
	colors: { accent: '', background: '', foreground: '', muted: '' },
	font: DEFAULT_SITE_FONT,
	buttonShape: 'rounded',
	spacing: 'normal',
	headerLayout: 'classic',
	footerLayout: 'columns',
	megaMenu: true,
	stickyHeader: true,
	headerButtons: [],
	footerMenuColumns: 2,
	showFooterMenu: true,
	showFooterMap: false,
	showSocialLinks: true,
	showCopyright: true,
	showBreadcrumb: false,
	copyrightText: '',
	copyrightTranslations: {},
};

// ---------- website information beyond the core settings ----------

// Added later, so information saved before them still reads
const laterText = (max: number) => optionalText(max).default('');

export const informationSchema = z.object({
	legalName: optionalText(200),
	tagline: optionalText(200),
	taglineTranslations: translations(200),
	faviconUrl: sourceUrl,
	// The first phone number itself is the one of the application settings
	phoneExtension: laterText(10),
	phone2: laterText(40),
	phone2Extension: laterText(10),
	mobile: laterText(40),
	whatsapp: laterText(40),
	city: optionalText(100),
	province: optionalText(100),
	postalCode: optionalText(20),
	country: optionalText(100),
});
export type TInformation = z.infer<typeof informationSchema>;

export const DEFAULT_INFORMATION: TInformation = {
	legalName: '',
	tagline: '',
	taglineTranslations: {},
	faviconUrl: '',
	phoneExtension: '',
	phone2: '',
	phone2Extension: '',
	mobile: '',
	whatsapp: '',
	city: '',
	province: '',
	postalCode: '',
	country: '',
};

export const siteQuerySchema = z.object({ locale: z.enum(CONTENT_LOCALES).optional() });
export type TSitemapPath = { path: string; updated_at: string; /** The same content in each language, this one included */ alternates: { locale: string; path: string }[] };

// ============================================
// DASHBOARD
// ============================================

export type TDashboardEntry = { id: string; type: 'page' | 'post'; locale: string; title: string; updated_at: string; published_at: string | null };

/** A count is `null` when the user may not see that kind of content */
export type TWebsiteSummary = {
	published_pages: number | null;
	published_posts: number | null;
	drafts: number;
	media: number | null;
	unread_submissions: number | null;
	/** Drafts, the last edited first */
	continue_editing: TDashboardEntry[];
	recently_published: TDashboardEntry[];
};

// ============================================
// SITE PACKAGES
// ============================================

/** A site package and the language to make it in */
export const applySitePackageSchema = z.object({ package: z.string().trim().min(1).max(60), locale: z.enum(CONTENT_LOCALES) });
export type TApplySitePackageRequest = z.infer<typeof applySitePackageSchema>;

export const sitePackagesQuerySchema = z.object({ locale: z.enum(CONTENT_LOCALES) });

/** What applying a package would do in a language: a page that already has its address is skipped, not made again */
export type TSitePackagePlan = {
	id: string;
	name: string;
	description: string;
	pages: { title: string; slug: string; action: 'create' | 'skip' }[];
	/** `reuse` when a form of that name and language exists */
	form: { name: string; action: 'create' | 'reuse' } | null;
	/** `none` when every page is in the menu already */
	menu: { action: 'create' | 'extend' | 'none'; items: number };
};

export type TSitePackageResult = { plan: TSitePackagePlan; created_pages: { id: string; title: string; slug: string }[]; skipped_pages: string[]; menu_items_added: number; form_id: string | null };
