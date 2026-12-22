import { z } from 'zod';
import { defineContent, text, linkUrl } from '../define';

/** An icon element: how big it is, the shape behind it and how that shape is filled. Its colour is the element's own colour */
export const ICON_SIZES = ['sm', 'md', 'lg', 'xl'] as const;
export const ICON_SHAPES = ['none', 'circle', 'rounded'] as const;
export const ICON_FILLS = ['soft', 'solid', 'outline'] as const;

export const iconContent = defineContent({
	label: 'Icon',
	shape: { name: text(60), link: linkUrl, size: z.enum(ICON_SIZES).optional(), shape: z.enum(ICON_SHAPES).optional(), fill: z.enum(ICON_FILLS).optional() },
	defaults: { name: 'Star', link: '' },
});
