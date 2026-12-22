import { defineContent, text, sourceUrl, items } from '../define';

export const testimonialsContent = defineContent({
	label: 'Testimonials',
	shape: { items: items({ quote: text(2000), name: text(150), role: text(150), imageUrl: sourceUrl }) },
	defaults: { items: [{ quote: 'What a customer said', name: 'Name', role: '', imageUrl: '' }] },
});
