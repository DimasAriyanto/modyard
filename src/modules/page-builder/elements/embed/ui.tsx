import { PictureInPicture2 } from 'lucide-react';
import { embedOf } from '../../embed-providers';
import { defineUi } from '../ui-types';
import { EmbedFields } from './embed-fields';

export const embedUi = defineUi('embed', {
	icon: PictureInPicture2,
	body: ({ element, editing }) => {
		const { url, height, title } = element.content;
		const embed = embedOf(url);

		if (editing) {
			// A note instead of the frame: the editor loads nothing from outside, and a click selects the element
			return (
				<div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-current/25 p-4 text-center text-sm opacity-70">
					{embed ? `${embed.label} appears here` : url.trim() ? 'This link cannot be embedded' : 'Paste a link to embed'}
				</div>
			);
		}
		if (!embed) return null;

		return (
			<iframe
				src={embed.src}
				title={title || embed.label}
				loading="lazy"
				sandbox={embed.sandbox}
				allow={embed.allow || undefined}
				referrerPolicy="strict-origin-when-cross-origin"
				style={{ height: height ?? embed.height }}
				className="w-full rounded-lg border-0"
			/>
		);
	},
	Fields: EmbedFields,
});
