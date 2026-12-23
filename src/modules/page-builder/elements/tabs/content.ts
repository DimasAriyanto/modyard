import { z } from 'zod';
import { defineContent, text } from '../define';

export const TABS_VARIANTS = ['pills', 'underline'] as const;
export const MAX_TABS = 12;
/** Room for formatted text, which is longer than the same words typed plain */
export const MAX_TAB_HTML = 20000;

export const tabsContent = defineContent({
	label: 'Tabs',
	shape: {
		items: z.array(z.object({ title: text(100), html: text(MAX_TAB_HTML) })).max(MAX_TABS),
		/** A filled strip, or a line under the active title */
		variant: z.enum(TABS_VARIANTS).optional(),
	},
	defaults: { items: [{ title: 'Tab', html: '<p>Content</p>' }] },
});
