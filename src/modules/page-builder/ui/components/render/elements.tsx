/** What each element looks like. No hooks, so it renders on the server and in the editor alike */
import type { ReactNode } from 'react';
import { cn } from '@/libs/utils';
import { FIT_TYPES, type TBlockData, type TElementSettings, type TElementType, type TPageDocument, type TPageElement } from '@/modules/page-builder/contracts';
import { ELEMENT_ORDER } from '@/modules/page-builder/elements/content';
import { uiOf } from '@/modules/page-builder/elements/ui';
import type { TInlineEdit } from '@/modules/page-builder/elements/ui-types';

export const ALIGNS = { left: 'text-left', center: 'text-center', right: 'text-right' };

/** Elements that hold running text, and so can change size */
export const SIZED_TYPES: TElementType[] = ELEMENT_ORDER.filter((type) => uiOf(type)?.sized);
/** Elements whose colour can change */
export const COLORED_TYPES: TElementType[] = ELEMENT_ORDER.filter((type) => uiOf(type)?.colored);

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

export type { TInlineEdit };

/** `null` when the element has nothing to show yet */
export function elementBody(element: TPageElement, document: TPageDocument, data?: TBlockData[string], editing?: boolean, inline?: TInlineEdit): ReactNode {
	// An element with its own folder draws itself
	const own = uiOf(element.type);
	if (own) return own.body({ element, editing, inline, document, data });

	// `group` is the only element that is not drawn here: the page renderer draws it, as it holds other elements
	return null;
}
