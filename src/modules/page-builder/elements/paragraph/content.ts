import { defineContent, text } from '../define';

export const paragraphContent = defineContent({
	label: 'Paragraph',
	shape: { text: text(5000) },
	defaults: { text: 'Write something here.' },
});
