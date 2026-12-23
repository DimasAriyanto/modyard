import { z } from 'zod';
import { defineContent, items, linkUrl, sourceUrl, text } from '../define';

export const CARD_VARIANTS = ['standard', 'feature'] as const;
export const CARD_STYLES = ['default', 'outline', 'filled'] as const;
export const CARD_RATIOS = ['video', 'square', 'portrait', 'wide'] as const;
export const CARD_LINK_STYLES = ['link', 'button'] as const;
/** The colour of one card, taken from the theme so it follows the site's colours */
export const CARD_TONES = ['default', 'muted', 'primary'] as const;

// Grid is the name of a section layout, so the element is called Cards
export const cardGridContent = defineContent({
	label: 'Cards',
	shape: {
		columns: z.number().int().min(1).max(4),
		/** Standard is a picture, words and a link; Feature adds an icon and a badge above the title */
		variant: z.enum(CARD_VARIANTS).optional(),
		cardStyle: z.enum(CARD_STYLES).optional(),
		ratio: z.enum(CARD_RATIOS).optional(),
		linkStyle: z.enum(CARD_LINK_STYLES).optional(),
		items: items({
			imageUrl: sourceUrl,
			title: text(300),
			text: text(2000),
			linkUrl,
			linkLabel: text(100),
			/** The name of an icon, for the Feature variant */
			icon: text(60).optional(),
			badge: text(40).optional(),
			tone: z.enum(CARD_TONES).optional(),
		}),
	},
	defaults: { columns: 3, items: [{ imageUrl: '', title: 'Card title', text: 'Card text', linkUrl: '', linkLabel: '' }] },
});
