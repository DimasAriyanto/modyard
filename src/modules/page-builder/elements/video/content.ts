import { defineContent, sourceUrl } from '../define';

export const videoContent = defineContent({
	label: 'Video',
	shape: { url: sourceUrl },
	defaults: { url: '' },
});
