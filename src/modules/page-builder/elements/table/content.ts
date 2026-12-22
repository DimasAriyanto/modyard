import { z } from 'zod';
import { defineContent, text } from '../define';

export const tableContent = defineContent({
	label: 'Table',
	shape: { rows: z.array(z.array(text(500)).max(12)).max(100), header: z.boolean(), caption: text(300) },
	defaults: { rows: [['Column 1', 'Column 2'], ['Value', 'Value']], header: true, caption: '' },
});
