import { z } from 'zod';
import { defineContent, text } from '../define';

/** What comes before each item. The first three make a bulleted list, the others a numbered one */
export const LIST_MARKERS = ['disc', 'circle', 'square', 'decimal', 'alpha', 'roman'] as const;
export const LIST_SPACINGS = ['tight', 'normal', 'loose'] as const;

export type TListMarker = (typeof LIST_MARKERS)[number];

export const listContent = defineContent({
	label: 'List',
	shape: {
		items: z.array(text(500)).max(50),
		/** Kept for lists saved before `marker` existed; `marker` wins when both are there */
		ordered: z.boolean(),
		marker: z.enum(LIST_MARKERS).optional(),
		spacing: z.enum(LIST_SPACINGS).optional(),
	},
	defaults: { items: ['First item'], ordered: false },
});

/** The marker a list shows, also for old lists that only know `ordered` */
export const markerOf = ({ marker, ordered }: { marker?: TListMarker; ordered: boolean }): TListMarker => marker ?? (ordered ? 'decimal' : 'disc');

export const isNumbered = (marker: TListMarker) => ['decimal', 'alpha', 'roman'].includes(marker);
