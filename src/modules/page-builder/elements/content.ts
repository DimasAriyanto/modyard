/**
 * Every element that has moved to its own folder, and the order the elements are offered in.
 * Nothing here needs React, so the server schema (`contracts.ts`) can read it
 */
import type { TElementType } from '../contracts';
import { alertContent } from './alert/content';
import { badgeContent } from './badge/content';
import { counterContent } from './counter/content';
import { progressContent } from './progress/content';

export const ELEMENT_CONTENT = {
	badge: badgeContent,
	counter: counterContent,
	alert: alertContent,
	progress: progressContent,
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
