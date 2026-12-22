import { defineContent, text } from '../define';

export const quoteContent = defineContent({
	label: 'Quote',
	shape: { text: text(2000), author: text(150) },
	defaults: { text: 'Quote', author: '' },
});
