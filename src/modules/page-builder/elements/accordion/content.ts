import { z } from 'zod';
import { defineContent, text } from '../define';

export const ACCORDION_VARIANTS = ['bordered', 'plain', 'cards'] as const;
export const ACCORDION_MODES = ['multiple', 'single'] as const;
/** Room for formatted text, which is longer than the same words typed plain */
export const MAX_ANSWER_HTML = 20000;

export const accordionContent = defineContent({
	label: 'Accordion',
	shape: {
		items: z
			.array(
				z.object({
					title: text(300),
					text: text(5000),
					/** The answer with formatting. It replaces `text` when it has words; the server cleans it like any text */
					html: text(MAX_ANSWER_HTML).optional(),
				}),
			)
			.max(50),
		/** One frame around all, no frame, or a box for each item */
		variant: z.enum(ACCORDION_VARIANTS).optional(),
		/** Whether opening an item closes the one that was open */
		mode: z.enum(ACCORDION_MODES).optional(),
		openFirst: z.boolean().optional(),
	},
	defaults: { items: [{ title: 'Question', text: 'Answer' }] },
});
