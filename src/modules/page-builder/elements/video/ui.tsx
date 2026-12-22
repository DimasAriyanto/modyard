import { Clapperboard } from 'lucide-react';
import { videoSource } from '@/modules/page-builder/ui/video';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const videoUi = defineUi('video', {
	icon: Clapperboard,
	body: ({ element }) => {
		const source = videoSource(element.content.url);
		if (!source) return null;
		return source.kind === 'embed' ? (
			<iframe
				src={source.url}
				title="Video"
				loading="lazy"
				allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
				allowFullScreen
				className="aspect-video w-full rounded-lg"
			/>
		) : (
			<video src={source.url} controls className="w-full rounded-lg" />
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return <TextField label="YouTube, Vimeo or video file address" value={element.content.url} onChange={(url) => patch(element, { url })} />;
	},
});
