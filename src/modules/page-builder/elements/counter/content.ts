import { z } from 'zod';
import { defineContent, text } from '../define';

export const counterContent = defineContent({
	label: 'Counter',
	shape: { value: z.number().int().min(0).max(1_000_000_000), prefix: text(20), suffix: text(20), label: text(150) },
	defaults: { value: 500, prefix: '', suffix: '+', label: 'Happy customers' },
});
