import { z } from 'zod';
import { defineContent, text } from '../define';

export const listContent = defineContent({
	label: 'List',
	shape: { items: z.array(text(500)).max(50), ordered: z.boolean() },
	defaults: { items: ['First item'], ordered: false },
});
