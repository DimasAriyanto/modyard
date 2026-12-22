import { z } from 'zod';
import { defineContent, text, items } from '../define';

export const pipelineContent = defineContent({
	label: 'Pipeline',
	shape: { direction: z.enum(['horizontal', 'vertical']), items: items({ title: text(300), text: text(2000) }) },
	defaults: { direction: 'horizontal', items: [{ title: 'Step 1', text: '' }, { title: 'Step 2', text: '' }] },
});
