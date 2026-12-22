import { z } from 'zod';
import { defineContent, text } from '../define';

export const progressContent = defineContent({
	label: 'Progress bar',
	shape: { label: text(150), value: z.number().int().min(0).max(100), showValue: z.boolean() },
	defaults: { label: 'Skill', value: 80, showValue: true },
});
