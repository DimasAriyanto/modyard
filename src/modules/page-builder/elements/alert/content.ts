import { z } from 'zod';
import { defineContent, text } from '../define';

export const ALERT_VARIANTS = ['info', 'success', 'warning', 'danger'] as const;

export const alertContent = defineContent({
	label: 'Alert',
	shape: { variant: z.enum(ALERT_VARIANTS), title: text(150), text: text(2000) },
	defaults: { variant: 'info', title: 'Good to know', text: 'Say something people should not miss.' },
});
