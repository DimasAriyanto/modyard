import { z } from 'zod';
import { defineContent, linkUrl, sourceUrl, text } from '../define';

export const IMAGE_SHAPES = ['rounded', 'square', 'leaf-left', 'leaf-right', 'arch', 'pill', 'circle', 'hexagon', 'diamond', 'triangle', 'pentagon', 'star'] as const;

export const imageContent = defineContent({
	label: 'Image',
	shape: { url: sourceUrl, alt: text(300), caption: text(300), link: linkUrl, shape: z.enum(IMAGE_SHAPES).optional(), fill: z.boolean().optional() },
	defaults: { url: '', alt: '', caption: '', link: '' },
});
