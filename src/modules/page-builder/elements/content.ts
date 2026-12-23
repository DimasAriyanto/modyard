/**
 * Every element that has its own folder, and the order the elements are offered in.
 * Nothing here needs React, so the server schema (`contracts.ts`) can read it
 */
import type { TElementType } from '../contracts';
import { accordionContent } from './accordion/content';
import { alertContent } from './alert/content';
import { badgeContent } from './badge/content';
import { buttonContent } from './button/content';
import { cardGridContent } from './card-grid/content';
import { counterContent } from './counter/content';
import { embedContent } from './embed/content';
import { formContent } from './form/content';
import { headingContent } from './heading/content';
import { iconContent } from './icon/content';
import { imageCollageContent } from './image-collage/content';
import { imageContent } from './image/content';
import { infoGridContent } from './info-grid/content';
import { listContent } from './list/content';
import { logoStripContent } from './logo-strip/content';
import { paragraphContent } from './paragraph/content';
import { pipelineContent } from './pipeline/content';
import { pricingTableContent } from './pricing-table/content';
import { preformattedContent } from './preformatted/content';
import { progressContent } from './progress/content';
import { quoteContent } from './quote/content';
import { richTextContent } from './rich-text/content';
import { socialContent } from './social/content';
import { tableOfContentsContent } from './table-of-contents/content';
import { tabsContent } from './tabs/content';
import { tableContent } from './table/content';
import { testimonialsContent } from './testimonials/content';
import { textContent } from './text/content';
import { videoContent } from './video/content';

export const ELEMENT_CONTENT = {
	text: textContent,
	heading: headingContent,
	paragraph: paragraphContent,
	'rich-text': richTextContent,
	image: imageContent,
	table: tableContent,
	'card-grid': cardGridContent,
	'pricing-table': pricingTableContent,
	form: formContent,
	badge: badgeContent,
	counter: counterContent,
	alert: alertContent,
	progress: progressContent,
	button: buttonContent,
	quote: quoteContent,
	list: listContent,
	video: videoContent,
	embed: embedContent,
	accordion: accordionContent,
	tabs: tabsContent,
	icon: iconContent,
	social: socialContent,
	preformatted: preformattedContent,
	'info-grid': infoGridContent,
	pipeline: pipelineContent,
	testimonials: testimonialsContent,
	'image-collage': imageCollageContent,
	'logo-strip': logoStripContent,
	'table-of-contents': tableOfContentsContent,
} as const;

/** The types that are defined in their own folder: every element but the group, which holds other elements and is written by hand */
export type TFolderType = keyof typeof ELEMENT_CONTENT;

/** `true` when the element is defined in a folder under `elements/`, which narrows the type to those */
export const isFolderType = (type: TElementType): type is TFolderType => type in ELEMENT_CONTENT;

/** The order of the tool list, and of the names kept in `ELEMENT_LABELS`. Every type appears once; a test checks it */
const ORDER = [
	'text',
	'heading',
	'paragraph',
	'rich-text',
	'image',
	'button',
	'list',
	'quote',
	'video',
	'embed',
	'accordion',
	'tabs',
	'badge',
	'icon',
	'social',
	'counter',
	'alert',
	'progress',
	'preformatted',
	'table',
	'info-grid',
	'card-grid',
	'pricing-table',
	'pipeline',
	'testimonials',
	'image-collage',
	'logo-strip',
	'table-of-contents',
	'form',
	'group',
] as const satisfies readonly TElementType[];

export const ELEMENT_ORDER: readonly TElementType[] = ORDER;

/** Does not compile when an element type is missing from the list above */
export const ORDER_IS_COMPLETE: [Exclude<TElementType, (typeof ORDER)[number]>] extends [never] ? true : never = true;
