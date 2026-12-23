import { z } from 'zod';
import { defineContent, text, linkUrl } from '../define';

export const BUTTON_VARIANTS = ['primary', 'secondary', 'outline', 'ghost', 'link'] as const;
export const BUTTON_SIZES = ['sm', 'md', 'lg'] as const;
export const BUTTON_DIRECTIONS = ['row', 'stack'] as const;
export const BUTTON_GAPS = ['sm', 'md', 'lg'] as const;
/** Buttons after the first one, so a row of buttons stays a row */
export const MAX_MORE_BUTTONS = 5;

export type TButtonVariant = (typeof BUTTON_VARIANTS)[number];

/** One button. The first button of an element sits in its content; the others are in `moreButtons` */
const moreButton = z.object({
	label: text(100),
	url: linkUrl,
	variant: z.enum(BUTTON_VARIANTS),
	newTab: z.boolean(),
	/** The link is a file to save rather than a page to open */
	download: z.boolean().optional(),
});

export const buttonContent = defineContent({
	label: 'Button',
	shape: {
		label: text(100),
		url: linkUrl,
		variant: z.enum(BUTTON_VARIANTS),
		newTab: z.boolean(),
		download: z.boolean().optional(),
		/** The size and the way the buttons sit are the element's, shared by all its buttons */
		size: z.enum(BUTTON_SIZES).optional(),
		direction: z.enum(BUTTON_DIRECTIONS).optional(),
		gap: z.enum(BUTTON_GAPS).optional(),
		moreButtons: z.array(moreButton).max(MAX_MORE_BUTTONS).optional(),
	},
	defaults: { label: 'Button', url: '', variant: 'primary', newTab: false },
});

export type TMoreButton = z.infer<typeof moreButton>;
