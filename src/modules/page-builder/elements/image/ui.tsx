import { Image } from 'lucide-react';
import { cn } from '@/libs/utils';
import { IMAGE_SHAPE_CLASSES, IMAGE_SHAPE_FORMS } from '@/modules/page-builder/elements/look';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { Picture } from '@/modules/page-builder/ui/components/render/parts';
import { ImageField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const imageUi = defineUi('image', {
	icon: Image,
	inline: true,
	body: ({ element, inline }) => {
		const { url, alt, caption, link, shape = 'rounded', fill } = element.content;
		if (!url) return null;
		// Filling keeps the outline of the shape but not its proportions: the picture covers the room it is given
		const image = <Picture src={url} alt={alt} className={fill ? cn('block min-h-0 w-full flex-1 object-cover', IMAGE_SHAPE_FORMS[shape]) : cn('inline-block max-w-full', IMAGE_SHAPE_CLASSES[shape])} />;
		return (
			<figure className={fill ? 'flex h-full flex-col' : undefined}>
				{link ? <a href={link} className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}>{image}</a> : image}
				{inline && (caption || inline.active) ? (
					<InlineText as="figcaption" single value={caption} placeholder="Add a caption" active={inline.active} onCommit={(text) => inline.onText('caption', text)} className="mt-2 text-sm opacity-70" />
				) : (
					!inline && caption && <figcaption className="mt-2 text-sm opacity-70">{plain(caption)}</figcaption>
				)}
			</figure>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<ImageField value={element.content.url} onChange={(url) => patch(element, { url })} />
				<TextField label="Description for screen readers" value={element.content.alt} onChange={(alt) => patch(element, { alt })} />
				<TextField label="Caption" value={element.content.caption} onChange={(caption) => patch(element, { caption })} />
				<TextField label="Link" value={element.content.link} onChange={(link) => patch(element, { link })} />
			</>
		);
	},
});
