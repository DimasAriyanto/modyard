import { z } from 'zod';
import { defineContent, text } from '../define';

export const HEADING_LINE_HEIGHTS = ['tight', 'normal', 'relaxed'] as const;

export const headingContent = defineContent({
	label: 'Heading',
	shape: {
		text: text(300),
		level: z.number().int().min(1).max(4),
		/** Name of an icon shown before the words */
		icon: text(60).optional(),
		/** Words of the heading that are drawn in the theme's main colour; the first match counts */
		highlight: text(300).optional(),
		lineHeight: z.enum(HEADING_LINE_HEIGHTS).optional(),
	},
	defaults: { text: 'Heading', level: 2 },
});
