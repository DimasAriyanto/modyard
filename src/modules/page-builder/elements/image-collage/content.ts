import { defineContent, text, sourceUrl, items } from '../define';

export const imageCollageContent = defineContent({
	label: 'Collage',
	shape: { items: items({ url: sourceUrl, alt: text(300) }, 8) },
	defaults: { items: [] },
});
