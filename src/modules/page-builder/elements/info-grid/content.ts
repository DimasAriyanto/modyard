import { z } from 'zod';
import { defineContent, text, items } from '../define';

// Grid is the name of a section layout, so the element is called Key facts
export const infoGridContent = defineContent({
	label: 'Key facts',
	shape: { columns: z.number().int().min(1).max(4), items: items({ label: text(150), value: text(300) }) },
	defaults: { columns: 2, items: [{ label: 'Label', value: 'Value' }] },
});
