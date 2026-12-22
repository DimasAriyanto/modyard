import { defineContent, text } from '../define';

export const tableOfContentsContent = defineContent({
	label: 'Contents',
	shape: { title: text(150) },
	defaults: { title: 'Contents' },
});
