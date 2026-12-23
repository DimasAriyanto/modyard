'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/libs/utils';
import type { TPageBlock } from '@/modules/page-builder/contracts';
import { GRID_COLUMNS, Picture } from './parts';

type TGalleryBlock = Extract<TPageBlock, { type: 'gallery' }>;

const GAPS = { sm: { gap: 'gap-1.5', space: 'mb-1.5' }, md: { gap: 'gap-3', space: 'mb-3' }, lg: { gap: 'gap-6', space: 'mb-6' } } as const;
const ASPECTS = { square: 'aspect-square', landscape: 'aspect-4/3', portrait: 'aspect-3/4', original: '' };
const MASONRY: Record<number, string> = { 2: 'columns-2', 3: 'columns-2 @2xl:columns-3', 4: 'columns-2 @2xl:columns-4', 5: 'columns-2 @2xl:columns-3 @5xl:columns-5', 6: 'columns-2 @2xl:columns-3 @5xl:columns-6' };

export function Gallery({ block, editing }: { block: TGalleryBlock; editing: boolean }) {
	const [open, setOpen] = useState<number | null>(null);
	const masonry = block.layout === 'masonry';
	const gap = GAPS[block.gap ?? 'md'];
	const images = block.limit ? block.items.slice(0, block.limit) : block.items;
	const shown = open === null ? null : images[open];

	return (
		<>
			<div className={cn(gap.gap, masonry ? MASONRY[block.columns] : cn('grid grid-cols-2', GRID_COLUMNS[block.columns]))}>
				{images.map((image, index) => {
					// The first picture of a featured gallery takes four cells
					const featured = block.layout === 'featured' && index === 0;
					const picture = (
						<Picture
							src={image.url}
							alt={image.alt || image.caption}
							className={cn('w-full rounded-lg object-cover', !masonry && block.aspect !== 'original' && ASPECTS[block.aspect], featured && 'h-full')}
						/>
					);

					return (
						<figure key={index} className={cn(masonry && cn(gap.space, 'break-inside-avoid'), featured && 'col-span-2 row-span-2')}>
							{block.lightbox && !editing ? (
								<button type="button" className="block h-full w-full cursor-zoom-in" onClick={() => setOpen(index)} aria-label={`Enlarge ${image.alt || image.caption || `image ${index + 1}`}`}>
									{picture}
								</button>
							) : (
								picture
							)}
							{block.showCaptions && image.caption && <figcaption className="mt-1 text-sm font-medium opacity-80">{image.caption}</figcaption>}
							{block.showDescriptions && image.description && <p className="mt-0.5 text-sm opacity-70">{image.description}</p>}
						</figure>
					);
				})}
			</div>

			<Dialog open={!!shown} onOpenChange={(value) => !value && setOpen(null)}>
				<DialogContent className="max-w-4xl" aria-describedby={undefined}>
					<DialogTitle className="pr-6 text-base">{shown?.caption || shown?.alt || 'Image'}</DialogTitle>
					{shown && <Picture src={shown.url} alt={shown.alt || shown.caption} className="max-h-[70vh] w-full object-contain" />}
					{shown?.description && <p className="text-sm opacity-80">{shown.description}</p>}
				</DialogContent>
			</Dialog>
		</>
	);
}
