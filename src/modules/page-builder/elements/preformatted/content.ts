import { defineContent, text } from '../define';

export const preformattedContent = defineContent({
	label: 'Preformatted',
	shape: { text: text(20_000) },
	defaults: { text: 'Preformatted text' },
});
