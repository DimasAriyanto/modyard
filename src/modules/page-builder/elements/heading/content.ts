import { z } from 'zod';
import { defineContent, text } from '../define';

export const headingContent = defineContent({
	label: 'Heading',
	shape: { text: text(300), level: z.number().int().min(1).max(4) },
	defaults: { text: 'Heading', level: 2 },
});
