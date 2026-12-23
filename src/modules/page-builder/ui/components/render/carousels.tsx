'use client';

import { useEffect, useState } from 'react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from '@/components/ui/carousel';
import { cn } from '@/libs/utils';
import type { TPageBlock } from '@/modules/page-builder/contracts';
import type { TInlineEdit } from './elements';
import { InlineText } from './inline-text';
import { plain } from './plain-text';
import { ButtonLink, Card, Picture } from './parts';

type TBlockOf<T extends TPageBlock['type']> = Extract<TPageBlock, { type: T }>;

const PER_VIEW = ['', '', '@2xl:basis-1/2', '@2xl:basis-1/2 @5xl:basis-1/3', '@2xl:basis-1/2 @5xl:basis-1/4'];

/** In the editor a carousel must not move by itself, nor fight the drag that reorders sections */
export function SlideCarousel({ block, editing, inline }: { block: TBlockOf<'carousel'>; editing: boolean; inline?: TInlineEdit }) {
	const [api, setApi] = useState<CarouselApi>();
	const [selected, setSelected] = useState(0);
	const [paused, setPaused] = useState(false);

	useEffect(() => {
		if (!api) return;
		const update = () => setSelected(api.selectedScrollSnap());
		queueMicrotask(update);
		api.on('select', update).on('reInit', update);
		return () => {
			api.off('select', update).off('reInit', update);
		};
	}, [api]);

	useEffect(() => {
		if (!api || editing || paused || !block.autoplay) return;
		// Motion that starts by itself is what this preference asks to stop
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const timer = window.setInterval(() => api.scrollNext(), block.autoplay * 1000);
		return () => window.clearInterval(timer);
	}, [api, editing, paused, block.autoplay]);

	const several = block.items.length > 1;

	return (
		<Carousel
			setApi={setApi}
			opts={{ loop: several, watchDrag: !editing }}
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocusCapture={() => setPaused(true)}
			onBlurCapture={() => setPaused(false)}
		>
			<CarouselContent className="ml-0">
				{block.items.map((slide, index) => (
					<CarouselItem key={index} className="pl-0">
						<div className={cn('relative flex items-center justify-center overflow-hidden px-14 py-10 text-center', slide.imageUrl ? 'text-white' : 'bg-muted text-foreground')} style={{ minHeight: block.minHeight }}>
							{slide.imageUrl && (
								<>
									<Picture src={slide.imageUrl} alt={slide.imageAlt} className="absolute inset-0 h-full w-full object-cover" />
									<div className="absolute inset-0 bg-black/40" />
								</>
							)}
							<div className="relative flex max-w-2xl flex-col items-center gap-3">
								{inline ? (
									<>
										{(slide.subtitle || inline.active) && <InlineText as="p" single value={slide.subtitle} placeholder="Subtitle" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.subtitle`, text)} className="text-sm font-semibold uppercase opacity-80" />}
										<InlineText as="h2" single value={slide.title} placeholder="Title" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="text-3xl font-bold tracking-tight @2xl:text-5xl" />
										{(slide.text || inline.active) && <InlineText as="p" value={slide.text} placeholder="Description" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.text`, text)} className="whitespace-pre-line opacity-90" />}
										{(slide.linkLabel || inline.active) && (
											<ButtonLink label={slide.linkLabel} url={slide.linkUrl}>
												<InlineText as="span" single value={slide.linkLabel} placeholder="Button" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.linkLabel`, text)} />
											</ButtonLink>
										)}
									</>
								) : (
									<>
										{slide.subtitle && <p className="text-sm font-semibold uppercase opacity-80">{plain(slide.subtitle)}</p>}
										{slide.title && <h2 className="text-3xl font-bold tracking-tight @2xl:text-5xl">{plain(slide.title)}</h2>}
										{slide.text && <p className="whitespace-pre-line opacity-90">{plain(slide.text)}</p>}
										{slide.linkLabel && <ButtonLink label={slide.linkLabel} url={slide.linkUrl} />}
									</>
								)}
							</div>
						</div>
					</CarouselItem>
				))}
			</CarouselContent>
			{several && block.showArrows && (
				<>
					<CarouselPrevious className="left-3 text-foreground" />
					<CarouselNext className="right-3 text-foreground" />
				</>
			)}
			{several && block.showDots && (
				<div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
					{block.items.map((_, index) => (
						<button
							key={index}
							type="button"
							aria-label={`Slide ${index + 1}`}
							aria-current={selected === index}
							onClick={() => api?.scrollTo(index)}
							// The ring keeps the dot visible on dark pictures, the fill on light slides
							className={cn('h-2 rounded-full bg-foreground ring-1 ring-background transition-all', selected === index ? 'w-6' : 'w-2 opacity-60')}
						/>
					))}
				</div>
			)}
		</Carousel>
	);
}

// Literal class names, so Tailwind finds them. The carousel starts with a 1rem edge that `gap` replaces
const CARD_GAPS = { sm: { row: '-ml-2', card: 'pl-2' }, md: { row: '', card: '' }, lg: { row: '-ml-8', card: 'pl-8' } } as const;

export function CardCarousel({ block, editing, inline }: { block: TBlockOf<'card-carousel'>; editing: boolean; inline?: TInlineEdit }) {
	const [api, setApi] = useState<CarouselApi>();
	const [selected, setSelected] = useState(0);
	const [stops, setStops] = useState(0);
	const [paused, setPaused] = useState(false);
	const { autoplay = 0, loop = false, showArrows = true, showDots = false, gap = 'md' } = block;

	useEffect(() => {
		if (!api) return;
		const update = () => {
			setSelected(api.selectedScrollSnap());
			setStops(api.scrollSnapList().length);
		};
		queueMicrotask(update);
		api.on('select', update).on('reInit', update);
		return () => {
			api.off('select', update).off('reInit', update);
		};
	}, [api]);

	useEffect(() => {
		if (!api || editing || paused || !autoplay) return;
		// Motion that starts by itself is what this preference asks to stop
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		// Without a loop the last stop goes back to the first, so the cards do not stay put for good
		const timer = window.setInterval(() => (api.canScrollNext() ? api.scrollNext() : api.scrollTo(0)), autoplay * 1000);
		return () => window.clearInterval(timer);
	}, [api, editing, paused, autoplay]);

	const several = stops > 1;

	return (
		<Carousel
			setApi={setApi}
			opts={{ align: 'start', loop, watchDrag: !editing }}
			className={cn(showArrows && 'px-12')}
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocusCapture={() => setPaused(true)}
			onBlurCapture={() => setPaused(false)}
		>
			<CarouselContent className={CARD_GAPS[gap].row}>
				{block.items.map((item, index) => (
					<CarouselItem key={index} className={cn(PER_VIEW[block.perView], CARD_GAPS[gap].card)}>
						<Card {...item} inline={inline && { active: inline.active, onText: (field, text) => inline.onText(`items.${index}.${field}`, text) }} />
					</CarouselItem>
				))}
			</CarouselContent>
			{showArrows && (
				<>
					<CarouselPrevious className="left-0 text-foreground" />
					<CarouselNext className="right-0 text-foreground" />
				</>
			)}
			{showDots && several && (
				<div className="mt-4 flex justify-center gap-1.5">
					{Array.from({ length: stops }, (_, index) => (
						<button
							key={index}
							type="button"
							aria-label={`Go to ${index + 1}`}
							aria-current={selected === index}
							onClick={() => api?.scrollTo(index)}
							className={cn('h-2 rounded-full bg-foreground transition-all', selected === index ? 'w-6' : 'w-2 opacity-40')}
						/>
					))}
				</div>
			)}
		</Carousel>
	);
}
