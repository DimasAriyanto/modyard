/** Ready-made sections, offered in the Templates dialog. A template is an ordinary section: nothing about it is stored */
import type { TColumnSettings, TElementType, TPageDocument, TPageElement, TPageSection } from '@/modules/page-builder/contracts';
import { createId } from '@/modules/page-builder/ui/document';

export const TEMPLATE_CATEGORIES = [
	['intro', 'Intro'],
	['columns', 'Columns'],
	['content', 'Content'],
	['action', 'Call to action'],
] as const;
export type TTemplateCategory = (typeof TEMPLATE_CATEGORIES)[number][0];

export type TSectionTemplate = {
	id: string;
	name: string;
	category: TTemplateCategory;
	/** Builds a new section every time, so no two inserted sections share an id */
	build: () => TPageSection;
};

type TAlign = 'left' | 'center' | 'right';

const part = <T extends TElementType>(type: T, content: Extract<TPageElement, { type: T }>['content'], align: TAlign = 'left') =>
	({ id: createId(), type, settings: { align }, content }) as TPageElement;

const text = (html: string, align: TAlign = 'left') => part('text', { html }, align);
const button = (label: string, variant: 'primary' | 'outline', align: TAlign = 'left') => part('button', { label, url: '', variant, newTab: false }, align);

/** Elements side by side, and stacked on a phone */
const row = (justify: 'left' | 'center', elements: TPageElement[]): TPageElement => ({
	id: createId(),
	type: 'group',
	settings: { align: 'left' },
	content: { flow: 'row', spacing: 'md', justify, itemsAlign: 'center', mobile: { flow: 'stack' }, elements },
});

type TColumnInput = { width?: [number, number]; settings?: TColumnSettings; elements: TPageElement[] };

/** A section from its columns. Widths are out of 12, for desktop and for tablet */
function build(settings: Partial<TPageSection['settings']>, columns: TColumnInput[]): TPageSection {
	const desktop = 12 / columns.length;

	return {
		id: createId(),
		settings: { background: 'none', padding: 'lg', width: 'contained', ...settings },
		columns: columns.map(({ width, settings: columnSettings, elements }) => ({
			id: createId(),
			width: { desktop: width?.[0] ?? desktop, tablet: width?.[1] ?? (columns.length > 1 ? 6 : 12), mobile: 12 },
			...(columnSettings ? { settings: columnSettings } : {}),
			elements,
		})),
	};
}

function mosaic(): TPageSection {
	type TTile = { width: [number, number]; rows: number; radius: NonNullable<TColumnSettings['radius']>; image?: string; elements?: TPageElement[] };
	const tiles: TTile[] = [
		{ width: [3, 6], rows: 2, radius: 'arch', image: '/demo/mosaic-1.svg' },
		{
			width: [6, 12],
			rows: 1,
			radius: 'leaf-a',
			elements: [text('<h2>Made by hand, found in town</h2><p>Say what makes this place different in a sentence or two.</p>'), button('Visit the shop', 'outline')],
		},
		{ width: [3, 6], rows: 2, radius: 'leaf-b', image: '/demo/mosaic-3.svg' },
		{ width: [3, 6], rows: 1, radius: 'pill', image: '/demo/mosaic-2.svg' },
		{ width: [3, 6], rows: 1, radius: 'leaf-a', image: '/demo/mosaic-4.svg' },
	];

	return {
		id: createId(),
		settings: { background: 'none', padding: 'lg', width: 'contained', layout: 'grid', rowHeight: 'md', gap: 'md' },
		columns: tiles.map(({ width, rows, radius, image, elements = [] }) => ({
			id: createId(),
			width: { desktop: width[0], tablet: width[1], mobile: 12 },
			settings: { radius, rows, ...(image ? { image } : { background: 'primary' as const, padding: 'lg' as const, align: 'center' as const }) },
			elements,
		})),
	};
}

const feature = (icon: string, title: string, body: string) =>
	({ elements: [part('icon', { name: icon, link: '', size: 'lg', shape: 'circle', fill: 'soft' }, 'center'), text(`<h3>${title}</h3><p>${body}</p>`, 'center')] }) satisfies TColumnInput;

export const SECTION_TEMPLATES: TSectionTemplate[] = [
	{
		id: 'hero-image',
		name: 'Hero with a picture behind',
		category: 'intro',
		build: () =>
			build({ width: 'full', image: '/demo/hero-shelves.svg', overlay: 'strong', minHeight: 'lg', align: 'center' }, [
				{
					elements: [
						part('badge', { text: 'Open since 2012' }, 'center'),
						text('<h1>Good food, slowly made</h1><p>One sentence that says what you do and who it is for.</p>', 'center'),
						row('center', [button('Get started', 'primary', 'center'), button('Learn more', 'outline', 'center')]),
					],
				},
			]),
	},
	{
		id: 'hero-split',
		name: 'Hero with text and a picture',
		category: 'intro',
		build: () =>
			build({ align: 'center' }, [
				{
					width: [6, 12],
					elements: [text('<h1>Say it clearly</h1><p>A short promise, then the way to take the next step.</p>'), row('left', [button('Get started', 'primary'), button('Learn more', 'outline')])],
				},
				{ width: [6, 12], elements: [part('image', { url: '/demo/mosaic-5.svg', alt: '', caption: '', link: '', shape: 'rounded' }, 'center')] },
			]),
	},
	{ id: 'mosaic', name: 'Mosaic of pictures and text', category: 'columns', build: mosaic },
	{
		id: 'features',
		name: 'Three features with icons',
		category: 'columns',
		build: () =>
			build({}, [
				feature('Truck', 'Fast delivery', 'Ordered today, at the door tomorrow.'),
				feature('ShieldCheck', 'Made to last', 'Built from materials we would use ourselves.'),
				feature('Headset', 'Real people', 'Write to us and a person answers.'),
			]),
	},
	{
		id: 'numbers',
		name: 'Key numbers',
		category: 'content',
		build: () =>
			build({ background: 'muted' }, [
				{
					elements: [
						text('<h2>Our work in numbers</h2>', 'center'),
						part('info-grid', { columns: 3, items: [{ label: 'Happy customers', value: '1,200' }, { label: 'Years in business', value: '12' }, { label: 'Products', value: '30' }] }),
					],
				},
			]),
	},
	{
		id: 'testimonials',
		name: 'What customers say',
		category: 'content',
		build: () =>
			build({}, [
				{
					elements: [
						text('<h2>What our customers say</h2>', 'center'),
						part('testimonials', {
							items: [
								{ quote: 'The only place I trust for this.', name: 'Maya', role: 'Caterer', imageUrl: '/demo/team-1.svg' },
								{ quote: 'They let me try before I buy.', name: 'Daniel', role: 'Regular since 2014', imageUrl: '/demo/team-2.svg' },
								{ quote: 'Quick, friendly and careful.', name: 'Ines', role: 'Neighbour', imageUrl: '/demo/team-3.svg' },
							],
						}),
					],
				},
			]),
	},
	{
		id: 'hero-plain',
		name: 'Heading and a short intro',
		category: 'intro',
		build: () => build({ background: 'muted' }, [{ elements: [text('<h1>Page title</h1><p>One or two sentences that say what this page is about.</p>', 'center')] }]),
	},
	{
		id: 'pricing',
		name: 'Three plans',
		category: 'content',
		build: () =>
			build({}, [
				{
					elements: [
						text('<h2>Simple pricing</h2><p>Pick the plan that fits. Change it any time.</p>', 'center'),
						part('card-grid', {
							columns: 3,
							items: [
								{ imageUrl: '', title: 'Starter: $9 a month', text: 'For trying things out. One user and the basics.', linkUrl: '/contact', linkLabel: 'Choose Starter' },
								{ imageUrl: '', title: 'Standard: $29 a month', text: 'For a growing team. Everything in Starter, and more room.', linkUrl: '/contact', linkLabel: 'Choose Standard' },
								{ imageUrl: '', title: 'Premium: $79 a month', text: 'For busy teams. Everything in Standard, with priority help.', linkUrl: '/contact', linkLabel: 'Choose Premium' },
							],
						}),
					],
				},
			]),
	},
	{
		id: 'contact-form',
		name: 'Contact details and a form',
		category: 'content',
		build: () =>
			build({}, [
				{
					width: [5, 12],
					elements: [text('<h2>Get in touch</h2><p>Tell us what you need and we will answer within a day.</p><p>Open Monday to Friday, 9:00 to 17:00.</p>')],
				},
				// The form is chosen after the page is made: forms belong to the site, not to the template
				{ width: [7, 12], elements: [part('form', { form_id: '' })] },
			]),
	},
	{
		id: 'call-to-action',
		name: 'Call to action',
		category: 'action',
		build: () =>
			build({ background: 'primary' }, [
				{
					elements: [text('<h2>Ready to start?</h2><p>Tell people what happens next, and how little it takes.</p>', 'center'), row('center', [button('Contact us', 'outline', 'center')])],
				},
			]),
	},
];

export const findTemplate = (id: string) => SECTION_TEMPLATES.find((template) => template.id === id);

/** Adds a new copy of the template after the given section, or at the end. Returns the section's id */
export function insertTemplate(document: TPageDocument, templateId: string, afterSectionId: string | null): { document: TPageDocument; id: string } | null {
	const template = findTemplate(templateId);
	if (!template) return null;

	const section = template.build();
	const at = document.sections.findIndex((item) => item.id === afterSectionId);
	const index = at === -1 ? document.sections.length : at + 1;

	return { document: { sections: document.sections.toSpliced(index, 0, section) }, id: section.id };
}

export const PAGE_TEMPLATE_CATEGORIES = [
	['home', 'Home'],
	['about', 'About'],
	['services', 'Services'],
	['pricing', 'Pricing'],
	['contact', 'Contact'],
] as const;
export type TPageTemplateCategory = (typeof PAGE_TEMPLATE_CATEGORIES)[number][0];

export type TPageTemplate = {
	id: string;
	name: string;
	category: TPageTemplateCategory;
	/** The section templates the page is made of, from top to bottom */
	sections: string[];
};

export const PAGE_TEMPLATES: TPageTemplate[] = [
	{ id: 'page-home', name: 'Home page', category: 'home', sections: ['hero-image', 'features', 'numbers', 'testimonials', 'call-to-action'] },
	{ id: 'page-about', name: 'About us', category: 'about', sections: ['hero-split', 'mosaic', 'numbers', 'call-to-action'] },
	{ id: 'page-services', name: 'Services', category: 'services', sections: ['hero-split', 'features', 'testimonials', 'call-to-action'] },
	{ id: 'page-pricing', name: 'Pricing', category: 'pricing', sections: ['hero-plain', 'pricing', 'call-to-action'] },
	{ id: 'page-contact', name: 'Contact', category: 'contact', sections: ['hero-plain', 'contact-form'] },
];

export const findPageTemplate = (id: string) => PAGE_TEMPLATES.find((template) => template.id === id);

/** The sections of a page template, new every time. An unknown template gives an empty page */
export function buildPageTemplate(id: string): TPageDocument {
	const template = findPageTemplate(id);

	return { sections: (template?.sections ?? []).flatMap((sectionId) => findTemplate(sectionId)?.build() ?? []) };
}
