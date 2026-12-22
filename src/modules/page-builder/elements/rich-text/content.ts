import { defineContent, text } from '../define';

export const richTextContent = defineContent({
	label: 'Rich text',
	shape: { html: text(100_000) },
	defaults: { html: '' },
});
