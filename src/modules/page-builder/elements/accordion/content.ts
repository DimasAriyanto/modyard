import { z } from 'zod';
import { defineContent, text } from '../define';

export const accordionContent = defineContent({
	label: 'Accordion',
	shape: { items: z.array(z.object({ title: text(300), text: text(5000) })).max(50) },
	defaults: { items: [{ title: 'Question', text: 'Answer' }] },
});
