import { z } from 'zod';
import { defineContent, text } from '../define';

export const QUOTE_VARIANTS = ['line', 'card'] as const;
export const QUOTE_SIDES = ['left', 'right'] as const;

export const quoteContent = defineContent({
	label: 'Quote',
	shape: {
		text: text(2000),
		author: text(150),
		/** A line beside the words, or the words in a box */
		variant: z.enum(QUOTE_VARIANTS).optional(),
		/** Which side the line is on; a card has no line */
		side: z.enum(QUOTE_SIDES).optional(),
		/** Keeps the author out of the page without losing it */
		hideAuthor: z.boolean().optional(),
	},
	defaults: { text: 'Quote', author: '' },
});
