import { z } from 'zod';
import { defineContent, text, linkUrl } from '../define';

export const buttonContent = defineContent({
	label: 'Button',
	shape: { label: text(100), url: linkUrl, variant: z.enum(['primary', 'outline']), newTab: z.boolean() },
	defaults: { label: 'Button', url: '', variant: 'primary', newTab: false },
});
