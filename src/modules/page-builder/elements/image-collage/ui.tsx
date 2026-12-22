import { Images } from 'lucide-react';
import { cn } from '@/libs/utils';
import { Picture } from '@/modules/page-builder/ui/components/render/parts';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const imageCollageUi = defineUi('image-collage', {
	icon: Images,
	body: ({ element }) => {
		const images = element.content.items.filter((item) => item.url);
		return images.length ? (
			<div className="grid grid-cols-2 gap-2">
				{images.map((image, index) => (
					// An odd one out takes the full width instead of leaving a hole
					<Picture
						key={index}
						src={image.url}
						alt={image.alt}
						className={cn('aspect-4/3 h-full w-full rounded-lg object-cover', images.length % 2 === 1 && index === 0 && 'col-span-2 aspect-video')}
					/>
				))}
			</div>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<ItemsField
				noun="image"
				items={element.content.items}
				fields={[{ key: 'url', label: 'Image', kind: 'image' }, { key: 'alt', label: 'Description' }]}
				blank={{ url: '', alt: '' }}
				max={8}
				onChange={(items) => patch(element, { items })}
			/>
		);
	},
});
