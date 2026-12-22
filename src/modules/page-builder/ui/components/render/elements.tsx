/** What each element looks like. No hooks, so it renders on the server and in the editor alike */
import type { ReactNode } from 'react';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { cn } from '@/libs/utils';
import { FIT_TYPES, type TBlockData, type TElementSettings, type TElementType, type TPageDocument, type TPageElement } from '@/modules/page-builder/contracts';
import { ELEMENT_ORDER } from '@/modules/page-builder/elements/content';
import { uiOf } from '@/modules/page-builder/elements/ui';
import type { TInlineEdit } from '@/modules/page-builder/elements/ui-types';
import { FormView } from './form-view';
import { hasInlineIcons, htmlWithIcons } from './html-with-icons';
import { InlineRichText } from './inline-rich-text';
import { InlineText } from './inline-text';
import { AddItem, ItemTools } from './item-controls';
import { plain } from './plain-text';
import { Card, GRID_COLUMNS, Picture } from './parts';
import { anchorId, withHeadingIds } from './headings';

export const textIsEmpty = (html: string) => !html.replace(/<p[^>]*><\/p>/g, '').trim();

// The outline of each shape: rounded corners, or a clip-path drawn on the picture's own width and height.
// A clip-path cuts a border and a shadow off, so they are not offered on the picture
export const IMAGE_SHAPE_FORMS = {
	rounded: 'rounded-lg',
	square: '',
	'leaf-left': 'rounded-md rounded-tl-[30%] rounded-br-[30%]',
	'leaf-right': 'rounded-md rounded-tr-[30%] rounded-bl-[30%]',
	arch: 'rounded-b-md rounded-t-full',
	pill: 'rounded-full',
	circle: 'rounded-full',
	hexagon: '[clip-path:polygon(25%_3%,75%_3%,100%_50%,75%_97%,25%_97%,0_50%)]',
	diamond: '[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]',
	triangle: '[clip-path:polygon(50%_0,100%_100%,0_100%)]',
	pentagon: '[clip-path:polygon(50%_0,100%_38%,82%_100%,18%_100%,0_38%)]',
	star: '[clip-path:polygon(50%_0,61%_35%,98%_35%,68%_57%,79%_91%,50%_70%,21%_91%,32%_57%,2%_35%,39%_35%)]',
};

// Each shape also fixes the picture's proportions, so a shape never looks squashed
const IMAGE_SHAPE_CLASSES = {
	rounded: `h-auto ${IMAGE_SHAPE_FORMS.rounded}`,
	square: 'h-auto',
	'leaf-left': `aspect-square object-cover ${IMAGE_SHAPE_FORMS['leaf-left']}`,
	'leaf-right': `aspect-square object-cover ${IMAGE_SHAPE_FORMS['leaf-right']}`,
	arch: `aspect-4/5 object-cover ${IMAGE_SHAPE_FORMS.arch}`,
	pill: `aspect-3/2 object-cover ${IMAGE_SHAPE_FORMS.pill}`,
	circle: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.circle}`,
	hexagon: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.hexagon}`,
	diamond: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.diamond}`,
	triangle: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.triangle}`,
	pentagon: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.pentagon}`,
	star: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.star}`,
};

export const ALIGNS = { left: 'text-left', center: 'text-center', right: 'text-right' };

export const RICH_TEXT =
	'[&_a]:underline [&_:is(h1,h2,h3,h4)]:scroll-mt-20 [&_:is(h1,h2,h3,h4)]:tracking-tight [&_h1]:mt-4 [&_h1]:mb-3 [&_h1]:text-3xl [&_h1]:font-bold @2xl:[&_h1]:text-5xl [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold @2xl:[&_h2]:text-3xl [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-xl [&_h3]:font-semibold [&_h4]:mt-3 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_:first-child]:mt-0 [&_img]:my-4 [&_img]:rounded-md [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_p]:leading-relaxed [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5';

/** Elements that hold running text, and so can change size */
export const SIZED_TYPES: TElementType[] = [...(['text', 'paragraph', 'rich-text'] as TElementType[]), ...ELEMENT_ORDER.filter((type) => uiOf(type)?.sized)];
/** Elements whose colour can change */
export const COLORED_TYPES: TElementType[] = [
	...(['text', 'heading', 'paragraph', 'rich-text'] as TElementType[]),
	...ELEMENT_ORDER.filter((type) => uiOf(type)?.colored),
];

// Spelled out because Tailwind only sees class names that appear literally in the source
export const TEXT_SIZE_CLASSES: Record<TElementSettings['textSize'] & string, string> = { sm: 'text-sm', base: 'text-base', lg: 'text-lg @2xl:text-xl', xl: 'text-2xl @2xl:text-3xl' };
export const TEXT_COLOR_CLASSES: Record<TElementSettings['color'] & string, string> = { default: '', muted: 'text-muted-foreground', primary: 'text-primary', destructive: 'text-destructive' };
const SPACE_BEFORE = { none: '', sm: 'mt-2', md: 'mt-4', lg: 'mt-8' };
const SPACE_AFTER = { none: '', sm: 'mb-2', md: 'mb-4', lg: 'mb-8' };
/** What an element leaves below it until told otherwise. The last one leaves none, as nothing follows it */
export const DEFAULT_SPACE_AFTER = 'mb-4 last:mb-0';
export const HIDE_ON = { mobile: '@max-2xl:hidden', tablet: '@2xl:@max-5xl:hidden', desktop: '@5xl:hidden' };
const WIDTH_CLASSES = {
	auto: '',
	// Kept to the side the element is aligned to
	narrow: { left: 'max-w-xl mr-auto', center: 'max-w-xl mx-auto', right: 'max-w-xl ml-auto' },
	// As small as the content, but never wider than the column, so long text still wraps. A row decides the sides itself (see `flowClasses`)
	fit: { left: 'w-fit max-w-full mr-auto', center: 'w-fit max-w-full mx-auto', right: 'w-fit max-w-full ml-auto' },
	full: '[&_img]:w-full [&_video]:w-full [&_a]:flex-1 [&_a]:justify-center',
};

/** A picture set to fill its column: the box takes the room the column has left, and the picture covers it */
export const fillsColumn = (element: TPageElement) => element.type === 'image' && !!element.content.fill;

/** Whether the box of this element can be made as small as its content */
export const isFit = (element: TPageElement) => (FIT_TYPES as readonly string[]).includes(element.type);

/** The classes the settings of an element put on the box around it. `editing` keeps hidden elements visible, dimmed. Where a column or group lays its elements side by side, it switches off the space above and below them (see `flowClasses`) */
export function elementClasses(element: TPageElement, editing: boolean) {
	const { align, spaceBefore = 'none', spaceAfter, width = 'auto', textSize, color = 'default', hideOn = [] } = element.settings;
	const sized = textSize && SIZED_TYPES.includes(element.type);

	return cn(
		ALIGNS[align],
		SPACE_BEFORE[spaceBefore],
		spaceAfter ? SPACE_AFTER[spaceAfter] : DEFAULT_SPACE_AFTER,
		width === 'narrow' ? WIDTH_CLASSES.narrow[align] : width === 'fit' ? isFit(element) && WIDTH_CLASSES.fit[align] : WIDTH_CLASSES[width],
		sized && TEXT_SIZE_CLASSES[textSize],
		COLORED_TYPES.includes(element.type) && TEXT_COLOR_CLASSES[color],
		editing ? hideOn.length > 0 && 'opacity-40' : hideOn.map((device) => HIDE_ON[device]),
	);
}

const HEADINGS = {
	1: 'text-3xl font-bold tracking-tight @2xl:text-5xl',
	2: 'text-2xl font-bold tracking-tight @2xl:text-3xl',
	3: 'text-xl font-semibold',
	4: 'text-lg font-semibold',
};

export type { TInlineEdit };

/** `null` when the element has nothing to show yet */
export function elementBody(element: TPageElement, document: TPageDocument, data?: TBlockData[string], editing?: boolean, inline?: TInlineEdit): ReactNode {
	// An element with its own folder draws itself
	const own = uiOf(element.type);
	if (own) return own.body({ element, editing, inline, document });

	switch (element.type) {
		case 'heading': {
			const Tag = `h${element.content.level}` as 'h1' | 'h2' | 'h3' | 'h4';
			// A size moves the look along the scale; the tag, which search engines read, stays
			const look = Math.min(4, Math.max(1, element.content.level + { sm: 1, base: 0, lg: -1, xl: -2 }[element.settings.textSize ?? 'base'])) as 1 | 2 | 3 | 4;

			if (inline) return <InlineText as={Tag} id={anchorId(element.id)} single value={element.content.text} placeholder="Heading" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={cn('scroll-mt-20', HEADINGS[look])} />;

			return element.content.text ? (
				<Tag id={anchorId(element.id)} className={cn('scroll-mt-20', HEADINGS[look])}>
					{plain(element.content.text)}
				</Tag>
			) : null;
		}
		case 'paragraph':
			if (inline) return <InlineText as="p" value={element.content.text} placeholder="Write something" active={inline.active} onCommit={(text) => inline.onText('text', text)} className="leading-relaxed whitespace-pre-line" />;

			return element.content.text ? <p className="leading-relaxed whitespace-pre-line">{plain(element.content.text)}</p> : null;
		case 'text': {
			if (inline) return <InlineRichText html={element.content.html} className={RICH_TEXT} active={inline.active} onCommit={(html) => inline.onText('html', html)} />;

			if (textIsEmpty(element.content.html)) return null;
			const html = withHeadingIds(sanitizeHtml(element.content.html), element.id);

			// Icons are not HTML, so a text that has them is built from elements
			return hasInlineIcons(html) ? <div className={RICH_TEXT}>{htmlWithIcons(html)}</div> : <div className={RICH_TEXT} dangerouslySetInnerHTML={{ __html: html }} />;
		}
		case 'rich-text':
			if (inline) return <InlineRichText html={element.content.html} className={RICH_TEXT} active={inline.active} onCommit={(html) => inline.onText('html', html)} />;

			return element.content.html.replace(/<p[^>]*><\/p>/g, '') ? (
				<div className={RICH_TEXT} dangerouslySetInnerHTML={{ __html: sanitizeHtml(element.content.html) }} />
			) : null;
		case 'image': {
			const { url, alt, caption, link, shape = 'rounded', fill } = element.content;
			if (!url) return null;
			// Filling keeps the outline of the shape but not its proportions: the picture covers the room it is given
			const image = <Picture src={url} alt={alt} className={fill ? cn('block min-h-0 w-full flex-1 object-cover', IMAGE_SHAPE_FORMS[shape]) : cn('inline-block max-w-full', IMAGE_SHAPE_CLASSES[shape])} />;
			return (
				<figure className={fill ? 'flex h-full flex-col' : undefined}>
					{link ? <a href={link} className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}>{image}</a> : image}
					{inline && (caption || inline.active) ? (
						<InlineText as="figcaption" single value={caption} placeholder="Add a caption" active={inline.active} onCommit={(text) => inline.onText('caption', text)} className="mt-2 text-sm opacity-70" />
					) : (
						!inline && caption && <figcaption className="mt-2 text-sm opacity-70">{plain(caption)}</figcaption>
					)}
				</figure>
			);
		}
		case 'table': {
			// On the canvas every row is shown, so a cell is found by the position it has in the content
			const all = element.content.rows.map((row, rowIndex) => ({ row, rowIndex }));
			const rows = inline ? all : all.filter(({ row }) => row.some((cell) => cell.trim()));
			if (!rows.length) return null;
			const head = element.content.header ? rows[0] : null;
			const cell = (value: string, rowIndex: number, index: number) =>
				inline ? <InlineText as="span" single value={value} placeholder="Cell" active={inline.active} onCommit={(text) => inline.onText(`rows.${rowIndex}.${index}`, text)} /> : plain(value);
			return (
				<div className="overflow-x-auto">
					<table className="w-full border-collapse text-left text-sm">
						{inline && (element.content.caption || inline.active) ? (
							<InlineText as="caption" single value={element.content.caption} placeholder="Add a caption" active={inline.active} onCommit={(text) => inline.onText('caption', text)} className="mb-2 text-left opacity-70" />
						) : (
							!inline && element.content.caption && <caption className="mb-2 text-left opacity-70">{plain(element.content.caption)}</caption>
						)}
						{head && (
							<thead>
								<tr>
									{head.row.map((value, index) => (
										<th key={index} className="border border-current/15 bg-current/5 px-3 py-2 font-semibold">{cell(value, head.rowIndex, index)}</th>
									))}
								</tr>
							</thead>
						)}
						<tbody>
							{rows.slice(head ? 1 : 0).map(({ row, rowIndex }) => (
								<tr key={rowIndex}>
									{row.map((value, index) => (
										<td key={index} className="border border-current/15 px-3 py-2">{cell(value, rowIndex, index)}</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			);
		}
		case 'card-grid': {
			const cards = inline ? element.content.items : element.content.items.filter((item) => item.title.trim() || item.imageUrl);
			return cards.length ? (
				<>
				<div className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[element.content.columns])}>
					{cards.map((item, index) =>
						inline ? (
							<div key={index} className="relative">
								<ItemTools controls={inline.items} index={index} />
								<Card {...item} inline={{ active: inline.active, onText: (field, text) => inline.onText(`items.${index}.${field}`, text) }} />
							</div>
						) : (
							<Card key={index} {...item} />
						),
					)}
				</div>
				<AddItem controls={inline?.items} label="Add card" />
				</>
			) : null;
		}
		case 'form':
			return data && 'form' in data ? <FormView form={data.form} preview={editing} /> : null;
	}
}
