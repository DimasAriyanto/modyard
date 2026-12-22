/**
 * Every element that has moved to its own folder, and the order the elements are offered in.
 * Nothing here needs React, so the server schema (`contracts.ts`) can read it
 */
import type { TElementType } from '../contracts';
import { alertContent } from './alert/content';
import { textContent } from './text/content';
import { headingContent } from './heading/content';
import { paragraphContent } from './paragraph/content';
import { richTextContent } from './rich-text/content';
import { imageContent } from './image/content';
import { tableContent } from './table/content';
import { cardGridContent } from './card-grid/content';
import { formContent } from './form/content';
import { badgeContent } from './badge/content';
import { counterContent } from './counter/content';
import { progressContent } from './progress/content';
import { buttonContent } from './button/content';
import { quoteContent } from './quote/content';
import { listContent } from './list/content';
import { videoContent } from './video/content';
import { accordionContent } from './accordion/content';
import { iconContent } from './icon/content';
import { socialContent } from './social/content';
import { preformattedContent } from './preformatted/content';
import { infoGridContent } from './info-grid/content';
import { pipelineContent } from './pipeline/content';
import { testimonialsContent } from './testimonials/content';
import { imageCollageContent } from './image-collage/content';
import { tableOfContentsContent } from './table-of-contents/content';

export const ELEMENT_CONTENT = {
	text: textContent,
	heading: headingContent,
	paragraph: paragraphContent,
	'rich-text': richTextContent,
	image: imageContent,
	table: tableContent,
	'card-grid': cardGridContent,
	form: formContent,
	badge: badgeContent,
	counter: counterContent,
	alert: alertContent,
	progress: progressContent,
	button: buttonContent,
	quote: quoteContent,
	list: listContent,
	video: videoContent,
	accordion: accordionContent,
	icon: iconContent,
	social: socialContent,
	preformatted: preformattedContent,
	'info-grid': infoGridContent,
	pipeline: pipelineContent,
	testimonials: testimonialsContent,
	'image-collage': imageCollageContent,
	'table-of-contents': tableOfContentsContent,
} as const;

/** The types that are defined in their own folder. The rest are still spread over the editor and the renderer */
export type TMovedType = keyof typeof ELEMENT_CONTENT;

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
	'accordion',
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
	'pipeline',
	'testimonials',
	'image-collage',
	'table-of-contents',
	'form',
	'group',
] as const satisfies readonly TElementType[];

export const ELEMENT_ORDER: readonly TElementType[] = ORDER;

/** Does not compile when an element type is missing from the list above */
export const ORDER_IS_COMPLETE: [Exclude<TElementType, (typeof ORDER)[number]>] extends [never] ? true : never = true;

export const movedContent = (type: TElementType) => (ELEMENT_CONTENT as Partial<Record<TElementType, (typeof ELEMENT_CONTENT)[TMovedType]>>)[type];
