import { defineContent, text } from '../define';

export const textContent = defineContent({
	label: 'Text',
	shape: { html: text(100_000) },
	defaults: { html: '<p>Write something here.</p>' },
});
