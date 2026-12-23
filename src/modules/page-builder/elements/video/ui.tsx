import { Clapperboard } from 'lucide-react';
import { cn } from '@/libs/utils';
import { videoSource } from '@/modules/page-builder/ui/video';
import { defineUi } from '../ui-types';
import { VIDEO_RATIOS } from './content';
import { VideoFields } from './video-fields';

const RATIO_CLASS: Record<(typeof VIDEO_RATIOS)[number], string> = {
	video: 'aspect-video',
	wide: 'aspect-[21/9]',
	standard: 'aspect-[4/3]',
	square: 'aspect-square',
	portrait: 'aspect-[9/16] max-w-sm mx-auto',
};

export const videoUi = defineUi('video', {
	icon: Clapperboard,
	body: ({ element }) => {
		const source = videoSource(element.content.url);
		if (!source) return null;
		const { poster, title, ratio = 'video' } = element.content;

		return source.kind === 'embed' ? (
			<iframe
				src={source.url}
				title={title || 'Video'}
				loading="lazy"
				allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
				allowFullScreen
				className={cn('w-full rounded-lg', RATIO_CLASS[ratio])}
			/>
		) : (
			// A file keeps its own shape unless one was chosen, so older pages look the same
			<video src={source.url} poster={poster || undefined} aria-label={title || undefined} controls preload={poster ? 'none' : 'metadata'} className={cn('w-full rounded-lg', element.content.ratio ? cn('bg-black object-contain', RATIO_CLASS[ratio]) : undefined)} />
		);
	},
	Fields: VideoFields,
});
