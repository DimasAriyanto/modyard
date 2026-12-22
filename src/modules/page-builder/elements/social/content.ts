import { z } from 'zod';
import { ICON_FILLS, ICON_SHAPES, ICON_SIZES } from '../icon/content';
import { defineContent, linkUrl } from '../define';

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'x', 'linkedin', 'youtube', 'tiktok', 'whatsapp', 'github', 'email', 'website'] as const;

export const socialContent = defineContent({
	label: 'Social icons',
	shape: { items: z.array(z.object({ network: z.enum(SOCIAL_NETWORKS), url: linkUrl })).max(12), size: z.enum(ICON_SIZES).optional(), shape: z.enum(ICON_SHAPES).optional(), fill: z.enum(ICON_FILLS).optional() },
	defaults: { items: [{ network: 'facebook', url: '' }, { network: 'instagram', url: '' }], size: 'sm', shape: 'circle', fill: 'soft' },
});
