import { defineContent, text } from '../define';

export const badgeContent = defineContent({
	label: 'Badge',
	shape: { text: text(100) },
	defaults: { text: 'Badge' },
});
