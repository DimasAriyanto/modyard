import { z } from 'zod';
import { defineContent, sourceUrl, text } from '../define';

export const VIDEO_RATIOS = ['video', 'wide', 'standard', 'square', 'portrait'] as const;

export const videoContent = defineContent({
	label: 'Video',
	shape: {
		url: sourceUrl,
		/** The picture shown before a video file is played. A YouTube or Vimeo player has its own */
		poster: sourceUrl.optional(),
		ratio: z.enum(VIDEO_RATIOS).optional(),
		/** What the video is about, for people who cannot see it */
		title: text(150).optional(),
	},
	defaults: { url: '' },
});
