/** What each element looks like. No hooks, so it renders on the server and in the editor alike */
import type { ReactNode } from 'react';
import { withoutIcons } from '@/components/inline-icon';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { CircleCheck, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { Icon, type IconName } from '@/components/icon';
import { cn } from '@/libs/utils';
import { FIT_TYPES, flattenElements, type TBlockData, type TElementSettings, type TElementType, type TPageDocument, type TPageElement } from '@/modules/page-builder/contracts';
import { videoSource } from '@/modules/page-builder/ui/video';
import { FormView } from './form-view';
import { hasInlineIcons, htmlWithIcons } from './html-with-icons';
import { InlineRichText } from './inline-rich-text';
import { CountUp } from './count-up';
import { InlineText } from './inline-text';
import { AddItem, focusOf, ItemTools, listKeys, type TItemControls } from './item-controls';
import { plain } from './plain-text';
import { SOCIAL_NAMES, SocialGlyph } from './social-glyphs';
import { ButtonLink, Card, GRID_COLUMNS, Picture } from './parts';

const anchorId = (elementId: string) => `h-${elementId}`;

export const textIsEmpty = (html: string) => !html.replace(/<p[^>]*><\/p>/g, '').trim();

/** The anchor of the n-th heading of a Text. The first keeps the address a Heading element had */
const headingAnchor = (elementId: string, index: number) => (index === 0 ? anchorId(elementId) : `${anchorId(elementId)}-${index}`);

/** Gives the headings inside a Text an address, so the contents list can link to them. Expects HTML that is already sanitized */
function withHeadingIds(html: string, elementId: string) {
	let index = 0;

	return html.replace(/<h([1-4])>/g, (_, level: string) => `<h${level} id="${headingAnchor(elementId, index++)}">`);
}

/** The h2 to h4 headings of a Text, for the contents list. Same order and count as `withHeadingIds` */
function textHeadings(html: string, elementId: string) {
	const found: { anchor: string; level: number; label: string }[] = [];
	let index = 0;
	for (const [, level, inner] of sanitizeHtml(html).matchAll(/<h([1-4])>([\s\S]*?)<\/h\1>/g)) {
		const anchor = headingAnchor(elementId, index++);
		const label = inner.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
		if (Number(level) > 1 && label) found.push({ anchor, level: Number(level), label });
	}

	return found;
}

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
const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

export const RICH_TEXT =
	'[&_a]:underline [&_:is(h1,h2,h3,h4)]:scroll-mt-20 [&_:is(h1,h2,h3,h4)]:tracking-tight [&_h1]:mt-4 [&_h1]:mb-3 [&_h1]:text-3xl [&_h1]:font-bold @2xl:[&_h1]:text-5xl [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold @2xl:[&_h2]:text-3xl [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-xl [&_h3]:font-semibold [&_h4]:mt-3 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_:first-child]:mt-0 [&_img]:my-4 [&_img]:rounded-md [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_p]:leading-relaxed [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5';

/** Elements that hold running text, and so can change size */
export const SIZED_TYPES: TElementType[] = ['text', 'paragraph', 'rich-text', 'quote', 'list'];
/** Elements whose colour can change */
export const COLORED_TYPES: TElementType[] = ['text', 'heading', 'paragraph', 'rich-text', 'quote', 'list', 'badge', 'icon', 'social', 'counter'];

// Spelled out because Tailwind only sees class names that appear literally in the source
export const ICON_GLYPH = { sm: 'size-5', md: 'size-8', lg: 'size-12', xl: 'size-16' };
export const ICON_BOX = { sm: 'size-10', md: 'size-16', lg: 'size-24', xl: 'size-32' };
export const ICON_SHAPE_CLASSES = { circle: 'rounded-full', rounded: 'rounded-2xl' };
const ALERT_LOOKS = {
	info: { box: 'border-primary/30 bg-primary/10', icon: 'text-primary', mark: Info },
	success: { box: 'border-success/30 bg-success/10', icon: 'text-success', mark: CircleCheck },
	warning: { box: 'border-warning/30 bg-warning/10', icon: 'text-warning', mark: TriangleAlert },
	danger: { box: 'border-destructive/30 bg-destructive/10', icon: 'text-destructive', mark: OctagonAlert },
};
export const ICON_FILL_CLASSES = { soft: 'bg-current/10', solid: 'bg-primary text-primary-foreground', outline: 'border-2 border-current' };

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

/** On the editor canvas, the text of some elements is typed over in place */
/** `onText` gets the path of the text in the content of the element, such as `label`, `items.2` or `items.2.title` */
export type TInlineEdit = { active: boolean; onText: (path: string, text: string) => void; items?: TItemControls };

/** `null` when the element has nothing to show yet */
export function elementBody(element: TPageElement, document: TPageDocument, data?: TBlockData[string], editing?: boolean, inline?: TInlineEdit): ReactNode {
	const { align } = element.settings;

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
		case 'button': {
			const { label, url, variant, newTab } = element.content;
			if (!label && !inline) return null;
			return (
				<div className={cn('flex', JUSTIFY[align])}>
					<ButtonLink label={label} url={url} variant={variant} newTab={newTab}>
						{inline && <InlineText as="span" single value={label} placeholder="Button" active={inline.active} onCommit={(text) => inline.onText('label', text)} />}
					</ButtonLink>
				</div>
			);
		}
		case 'list': {
			// On the canvas every item is shown, even an empty one, so it can be typed into
			const items = inline ? element.content.items : element.content.items.filter((item) => item.trim());
			if (!items.length) return null;
			const Tag = element.content.ordered ? 'ol' : 'ul';
			return (
				<>
					<Tag className={cn('space-y-1 pl-5 text-left', element.content.ordered ? 'list-decimal' : 'list-disc', align !== 'left' && 'inline-block')}>
						{items.map((item, index) =>
							inline ? (
								<li key={index} className="relative">
									<InlineText as="span" single value={item} placeholder="List item" active={inline.active} onCommit={(text) => inline.onText(`items.${index}`, text)} className="block" {...listKeys(inline.items, index)} />
									<ItemTools controls={inline.items} index={index} />
								</li>
							) : (
								<li key={index}>{plain(item)}</li>
							),
						)}
					</Tag>
					<AddItem controls={inline?.items} />
				</>
			);
		}
		case 'quote':
			return element.content.text || inline ? (
				<blockquote className="border-l-4 border-current/30 pl-4 text-left">
					{inline ? (
						<InlineText as="p" value={element.content.text} placeholder="Quote" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={cn('italic whitespace-pre-line', !element.settings.textSize && 'text-lg')} />
					) : (
						<p className={cn('italic whitespace-pre-line', !element.settings.textSize && 'text-lg')}>{plain(element.content.text)}</p>
					)}
					{element.content.author && <footer className="mt-2 text-sm opacity-70">— {element.content.author}</footer>}
				</blockquote>
			) : null;
		case 'video': {
			const source = videoSource(element.content.url);
			if (!source) return null;
			return source.kind === 'embed' ? (
				<iframe
					src={source.url}
					title="Video"
					loading="lazy"
					allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
					allowFullScreen
					className="aspect-video w-full rounded-lg"
				/>
			) : (
				<video src={source.url} controls className="w-full rounded-lg" />
			);
		}
		case 'accordion': {
			const items = inline ? element.content.items : element.content.items.filter((item) => item.title.trim());
			if (!items.length) return null;
			return (
				<>
				<div className="divide-y divide-current/15 rounded-lg border border-current/15 text-left">
					{items.map((item, index) =>
						inline ? (
							// Open and without the toggle, so both the question and the answer can be typed into
							<div key={index} className="relative px-4 py-3">
								<ItemTools controls={inline.items} index={index} />
								<InlineText as="p" single value={item.title} placeholder="Question" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="font-medium" />
								<InlineText as="p" value={item.text} placeholder="Answer" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.text`, text)} className="mt-2 text-sm leading-relaxed whitespace-pre-line opacity-80" />
							</div>
						) : (
							// <details> keeps this working without any script
							<details key={index} className="group px-4 py-3">
								<summary className="cursor-pointer font-medium">{plain(item.title)}</summary>
								<p className="mt-2 text-sm leading-relaxed whitespace-pre-line opacity-80">{plain(item.text)}</p>
							</details>
						),
					)}
				</div>
				<AddItem controls={inline?.items} label="Add question" />
				</>
			);
		}
		case 'badge': {
			const look = 'inline-flex rounded-full border border-current/30 px-3 py-1 text-xs font-medium';
			if (inline) return <InlineText as="span" single value={element.content.text} placeholder="Badge" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={look} />;

			return element.content.text ? <span className={look}>{plain(element.content.text)}</span> : null;
		}
		case 'icon': {
			const { name, link, size = 'md', shape = 'none', fill = 'soft' } = element.content;
			if (!name) return null;
			const glyph = <Icon name={name as IconName} className={ICON_GLYPH[size]} aria-hidden />;
			const look = shape === 'none' ? glyph : <span className={cn('inline-flex items-center justify-center', ICON_BOX[size], ICON_SHAPE_CLASSES[shape], ICON_FILL_CLASSES[fill])}>{glyph}</span>;

			return <div className={cn('flex', JUSTIFY[align])}>{link ? <a href={link} aria-label={name}>{look}</a> : look}</div>;
		}
		case 'social': {
			const { items, size = 'sm', shape = 'circle', fill = 'soft' } = element.content;
			// On the canvas every one is shown, even without an address yet, so it can be seen while it is filled in
			const shown = inline ? items : items.filter((item) => item.url);
			if (!shown.length) return null;

			return (
				<ul className={cn('flex flex-wrap gap-3', JUSTIFY[align])}>
					{shown.map((item, index) => {
						const glyph = <SocialGlyph network={item.network} className={ICON_GLYPH[size]} />;
						const look = shape === 'none' ? glyph : <span className={cn('inline-flex items-center justify-center', ICON_BOX[size], ICON_SHAPE_CLASSES[shape], ICON_FILL_CLASSES[fill])}>{glyph}</span>;
						const outside = /^https?:/i.test(item.url);

						return (
							<li key={index}>
								{item.url ? (
									<a href={item.url} aria-label={SOCIAL_NAMES[item.network]} {...(outside && { target: '_blank', rel: 'noopener noreferrer' })}>
										{look}
									</a>
								) : (
									look
								)}
							</li>
						);
					})}
				</ul>
			);
		}
		case 'counter': {
			const { value, prefix, suffix, label } = element.content;
			const number = (
				<p className="text-4xl font-bold tracking-tight @2xl:text-5xl">
					{prefix}
					{/* Still on the canvas, where counting up would only get in the way */}
					{editing ? value.toLocaleString('en-US') : <CountUp value={value} />}
					{suffix}
				</p>
			);
			if (inline) {
				return (
					<div>
						{number}
						<InlineText as="p" single value={label} placeholder="What it counts" active={inline.active} onCommit={(text) => inline.onText('label', text)} className="mt-1 opacity-70" />
					</div>
				);
			}

			return (
				<div>
					{number}
					{label && <p className="mt-1 opacity-70">{plain(label)}</p>}
				</div>
			);
		}
		case 'alert': {
			const { variant, title, text } = element.content;
			const look = ALERT_LOOKS[variant];
			const Mark = look.mark;
			if (!inline && !title && !text) return null;

			return (
				<div role="note" className={cn('flex gap-3 rounded-lg border p-4 text-left', look.box)}>
					<Mark className={cn('mt-0.5 size-5 shrink-0', look.icon)} aria-hidden />
					<div className="min-w-0 flex-1">
						{inline ? (
							<>
								<InlineText as="p" single value={title} placeholder="Title (optional)" active={inline.active} onCommit={(value) => inline.onText('title', value)} className="font-semibold" />
								<InlineText as="p" value={text} placeholder="What people should know" active={inline.active} onCommit={(value) => inline.onText('text', value)} className="mt-1 text-sm whitespace-pre-line opacity-90" />
							</>
						) : (
							<>
								{title && <p className="font-semibold">{plain(title)}</p>}
								{text && <p className={cn('text-sm whitespace-pre-line opacity-90', title && 'mt-1')}>{plain(text)}</p>}
							</>
						)}
					</div>
				</div>
			);
		}
		case 'progress': {
			const { label, value, showValue } = element.content;
			if (!inline && !label && !showValue) return null;

			return (
				<div className="text-left">
					<div className="mb-1 flex items-baseline justify-between gap-3 text-sm font-medium">
						{inline ? (
							<InlineText as="span" single value={label} placeholder="What it measures" active={inline.active} onCommit={(text) => inline.onText('label', text)} className="min-w-0 flex-1" />
						) : (
							<span className="min-w-0 flex-1">{plain(label)}</span>
						)}
						{showValue && <span className="opacity-70">{value}%</span>}
					</div>
					<div role="progressbar" aria-label={label || 'Progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2.5 overflow-hidden rounded-full bg-current/15">
						<div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
					</div>
				</div>
			);
		}
		case 'preformatted':
			if (inline) return <InlineText as="pre" icons={false} value={element.content.text} placeholder="Code or fixed text" active={inline.active} onCommit={(text) => inline.onText('text', text)} className="overflow-x-auto rounded-lg border border-current/15 bg-current/5 p-4 text-left font-mono text-sm" />;

			return element.content.text ? (
				<pre className="overflow-x-auto rounded-lg border border-current/15 bg-current/5 p-4 text-left font-mono text-sm">{element.content.text}</pre>
			) : null;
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
		case 'info-grid': {
			const entries = inline ? element.content.items : element.content.items.filter((item) => item.label.trim() || item.value.trim());
			return entries.length ? (
				<>
				<dl className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[element.content.columns])}>
					{entries.map((item, index) => (
						<div key={index} className="relative rounded-lg border border-current/15 p-4">
							{inline ? (
								<>
									<ItemTools controls={inline.items} index={index} />
									<InlineText as="dt" single value={item.label} placeholder="Label" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.label`, text)} className="text-sm opacity-70" />
									<InlineText as="dd" single value={item.value} placeholder="Value" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.value`, text)} className="mt-1 text-xl font-semibold" />
								</>
							) : (
								<>
									<dt className="text-sm opacity-70">{plain(item.label)}</dt>
									<dd className="mt-1 text-xl font-semibold">{plain(item.value)}</dd>
								</>
							)}
						</div>
					))}
				</dl>
				<AddItem controls={inline?.items} />
				</>
			) : null;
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
		case 'pipeline': {
			const steps = inline ? element.content.items : element.content.items.filter((item) => item.title.trim());
			const horizontal = element.content.direction === 'horizontal';
			return steps.length ? (
				<>
				<ol className={cn('flex flex-col gap-4 text-left', horizontal && '@2xl:flex-row')}>
					{steps.map((step, index) => (
						<li key={index} className={cn('relative flex flex-1 gap-3', horizontal && '@2xl:flex-col')}>
							{inline && <ItemTools controls={inline.items} index={index} />}
							<span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-current/30 text-sm font-semibold">{index + 1}</span>
							<div>
								{inline ? (
									<>
										<InlineText as="p" single value={step.title} placeholder="Step" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="font-semibold" />
										{(step.text || inline.active) && (
											<InlineText as="p" value={step.text} placeholder="Description" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.text`, text)} className="mt-1 text-sm whitespace-pre-line opacity-80" />
										)}
									</>
								) : (
									<>
										<p className="font-semibold">{plain(step.title)}</p>
										{step.text && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{plain(step.text)}</p>}
									</>
								)}
							</div>
						</li>
					))}
				</ol>
				<AddItem controls={inline?.items} label="Add step" />
				</>
			) : null;
		}
		case 'testimonials': {
			const entries = inline ? element.content.items : element.content.items.filter((item) => item.quote.trim());
			return entries.length ? (
				<>
				<div className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[Math.min(entries.length, 3)])}>
					{entries.map((item, index) => (
						<figure key={index} className="relative flex flex-col gap-4 rounded-lg border border-current/15 p-5 text-left">
							{inline && <ItemTools controls={inline.items} index={index} />}
							<blockquote className="flex-1 whitespace-pre-line">
								“
								{inline ? <InlineText as="span" value={item.quote} placeholder="What they said" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.quote`, text)} /> : plain(item.quote)}”
							</blockquote>
							<figcaption className="flex items-center gap-3">
								{item.imageUrl && <Picture src={item.imageUrl} alt="" className="size-10 rounded-full object-cover" />}
								<div className="text-sm">
									{inline ? (
										<>
											<InlineText as="p" single value={item.name} placeholder="Name" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.name`, text)} className="font-semibold" />
											<InlineText as="p" single value={item.role} placeholder="Role" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.role`, text)} className="opacity-70" />
										</>
									) : (
										<>
											<p className="font-semibold">{plain(item.name)}</p>
											<p className="opacity-70">{plain(item.role)}</p>
										</>
									)}
								</div>
							</figcaption>
						</figure>
					))}
				</div>
				<AddItem controls={inline?.items} label="Add testimonial" />
				</>
			) : null;
		}
		case 'image-collage': {
			const images = element.content.items.filter((item) => item.url);
			return images.length ? (
				<div className="grid grid-cols-2 gap-2">
					{images.map((image, index) => (
						// An odd one out takes the full width instead of leaving a hole
						<Picture
							key={index}
							src={image.url}
							alt={image.alt}
							className={cn('aspect-4/3 h-full w-full rounded-lg object-cover', images.length % 2 === 1 && index === 0 && 'col-span-2 aspect-video')}
						/>
					))}
				</div>
			) : null;
		}
		case 'form':
			return data && 'form' in data ? <FormView form={data.form} preview={editing} /> : null;
		case 'table-of-contents': {
			const headings = document.sections
				.flatMap((section) => section.columns.flatMap((column) => flattenElements(column.elements)))
				.flatMap((item) => {
					if (item.type === 'text') return textHeadings(item.content.html, item.id);

					return item.type === 'heading' && item.content.level > 1 && item.content.text ? [{ anchor: anchorId(item.id), level: item.content.level, label: withoutIcons(item.content.text) }] : [];
				});
			return headings.length ? (
				<nav aria-label={element.content.title || 'Contents'} className="rounded-lg border border-current/15 p-4 text-left">
					{inline && (element.content.title || inline.active) ? (
						<InlineText as="p" single value={element.content.title} placeholder="Title (optional)" active={inline.active} onCommit={(text) => inline.onText('title', text)} className="mb-2 font-semibold" />
					) : (
						!inline && element.content.title && <p className="mb-2 font-semibold">{plain(element.content.title)}</p>
					)}
					<ul className="space-y-1 text-sm">
						{headings.map((item) => (
							<li key={item.anchor} className={cn(item.level === 3 && 'pl-4', item.level === 4 && 'pl-8')}>
								<a href={`#${item.anchor}`} className="hover:underline">{item.label}</a>
							</li>
						))}
					</ul>
				</nav>
			) : null;
		}
	}
}
