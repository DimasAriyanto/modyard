import { z } from 'zod';
import { defineContent, items, linkUrl, sourceUrl, text } from '../define';

// Grid is the name of a section layout, so the element is called Cards
export const cardGridContent = defineContent({
	label: 'Cards',
	shape: {
		columns: z.number().int().min(1).max(4),
		items: items({ imageUrl: sourceUrl, title: text(300), text: text(2000), linkUrl, linkLabel: text(100) }),
	},
	defaults: { columns: 3, items: [{ imageUrl: '', title: 'Card title', text: 'Card text', linkUrl: '', linkLabel: '' }] },
});
