import { defineContent, text } from '../define';

// Kept on the Forms screen; an empty ID means nothing is chosen yet
export const formContent = defineContent({
	label: 'Form',
	shape: { form_id: text(40) },
	defaults: { form_id: '' },
});
