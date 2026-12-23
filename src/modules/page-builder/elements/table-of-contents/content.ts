import { z } from 'zod';
import { defineContent, text } from '../define';

export const CONTENTS_VARIANTS = ['box', 'plain', 'line'] as const;
export const HEADING_LEVELS = [1, 2, 3, 4] as const;
/** What the list shows when nothing was chosen: the headings of level 2 down, as before */
export const DEFAULT_FROM_LEVEL = 2;
export const DEFAULT_TO_LEVEL = 4;

const level = z.number().int().min(1).max(4);

export const tableOfContentsContent = defineContent({
	label: 'Contents',
	shape: {
		title: text(150),
		/** A frame, bare words, or a line beside them */
		variant: z.enum(CONTENTS_VARIANTS).optional(),
		fromLevel: level.optional(),
		toLevel: level.optional(),
		/** 1, 1.1, 1.2 ... before each heading */
		numbered: z.boolean().optional(),
		/** The title opens and closes the list */
		collapsible: z.boolean().optional(),
		/** Whether a collapsible list starts open */
		openByDefault: z.boolean().optional(),
	},
	defaults: { title: 'Contents' },
});
