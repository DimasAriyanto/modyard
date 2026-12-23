import { z } from 'zod';
import { defineContent, items, linkUrl, sourceUrl, text } from '../define';

export const MAX_LOGOS = 30;

export const logoStripContent = defineContent({
	label: 'Logo strip',
	shape: {
		items: items({ url: sourceUrl, alt: text(300), linkUrl }, MAX_LOGOS),
		/** Logos in shades of grey until the pointer is over one */
		grayscale: z.boolean().optional(),
		/** Moves slowly sideways. Visitors who asked for less motion see them standing still */
		scroll: z.boolean().optional(),
	},
	defaults: { items: [] },
});
