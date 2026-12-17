/** Sections that lay themselves out. Carousels and the gallery lightbox need the browser */
import { cn } from '@/libs/utils';
import type { TBlockData, TPageBlock } from '@/modules/page-builder/contracts';
import { CardCarousel, SlideCarousel } from './carousels';
import { CatalogCards } from './catalog';
import { AlbumPictures, DownloadList, PostCards } from './content';
import { Gallery } from './gallery';
import { ButtonLink, Picture } from './parts';

type TBlockOf<T extends TPageBlock['type']> = Extract<TPageBlock, { type: T }>;

const Heading = ({ children }: { children: string }) =>
	children ? <h2 className="mb-6 text-center text-2xl font-bold tracking-tight @2xl:text-3xl">{children}</h2> : null;

const empty = (editing: boolean, label: string) =>
	editing ? <div className="rounded-md border border-dashed border-current/30 p-6 text-center text-sm opacity-60">{label}</div> : null;

function Hero({ block }: { block: TBlockOf<'hero'> }) {
	const overlay = block.layout === 'overlay' && !!block.imageUrl;
	const split = block.layout === 'split';

	const text = (
		<div className={cn('flex flex-col gap-4', split ? 'items-start text-left' : 'mx-auto max-w-3xl items-center text-center')}>
			{block.eyebrow && <p className="text-sm font-semibold tracking-wide uppercase opacity-70">{block.eyebrow}</p>}
			<h1 className="text-3xl font-bold tracking-tight @2xl:text-5xl">
				{block.heading} {block.highlight && <span className="underline decoration-4 underline-offset-8">{block.highlight}</span>}
			</h1>
			{block.description && <p className="text-base whitespace-pre-line opacity-90 @2xl:text-lg">{block.description}</p>}
			{(block.primaryLabel || block.secondaryLabel) && (
				<div className="mt-2 flex flex-wrap justify-center gap-3">
					{block.primaryLabel && <ButtonLink label={block.primaryLabel} url={block.primaryUrl} />}
					{block.secondaryLabel && <ButtonLink label={block.secondaryLabel} url={block.secondaryUrl} variant="outline" />}
				</div>
			)}
		</div>
	);

	return (
		<div className={cn('relative flex items-center overflow-hidden px-4 py-12 @2xl:px-12', overlay && 'text-white')} style={{ minHeight: block.minHeight }}>
			{overlay && (
				<>
					<Picture src={block.imageUrl} alt={block.imageAlt} className="absolute inset-0 h-full w-full object-cover" />
					<div className="absolute inset-0 bg-black/50" />
				</>
			)}
			{split ? (
				<div className="grid w-full items-center gap-8 @3xl:grid-cols-2">
					{text}
					{block.imageUrl && <Picture src={block.imageUrl} alt={block.imageAlt} className="w-full rounded-lg object-cover" />}
				</div>
			) : (
				<div className="relative w-full">
					{text}
					{!overlay && block.imageUrl && <Picture src={block.imageUrl} alt={block.imageAlt} className="mx-auto mt-8 w-full max-w-3xl rounded-lg" />}
				</div>
			)}
		</div>
	);
}

function Separator({ block }: { block: TBlockOf<'separator'> }) {
	const line = <span className={cn('h-0 flex-1 border-t border-current/20', { dashed: 'border-dashed', dotted: 'border-dotted', solid: '' }[block.line])} />;

	return (
		<div className="flex items-center gap-4" role="separator">
			{block.label ? (
				<>
					{block.align !== 'left' && line}
					<span className="text-sm font-medium opacity-70">{block.label}</span>
					{block.align !== 'right' && line}
				</>
			) : (
				line
			)}
		</div>
	);
}

function Milestones({ block }: { block: TBlockOf<'milestones'> }) {
	const entries = block.items.filter((item) => item.title.trim() || item.period.trim());

	return (
		<>
			<Heading>{block.heading}</Heading>
			{block.variant === 'timeline' ? (
				<ol className="mx-auto max-w-2xl border-l-2 border-current/20 text-left">
					{entries.map((item, index) => (
						<li key={index} className="relative pb-8 pl-6 last:pb-0">
							<span className="absolute top-1 -left-[7px] size-3 rounded-full bg-current" />
							<p className="text-sm font-semibold opacity-70">{item.period}</p>
							<p className="text-lg font-semibold">{item.title}</p>
							{item.text && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{item.text}</p>}
						</li>
					))}
				</ol>
			) : (
				<ol className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
					{entries.map((item, index) => (
						<li key={index} className="rounded-lg border border-current/15 p-5">
							<p className="text-2xl font-bold">{item.period}</p>
							<p className="mt-2 font-semibold">{item.title}</p>
							{item.text && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{item.text}</p>}
						</li>
					))}
				</ol>
			)}
		</>
	);
}

export function BlockView({ block, editing, data }: { block: TPageBlock; editing: boolean; data?: TBlockData[string] }) {
	switch (block.type) {
		case 'latest-posts': {
			const posts = data && 'posts' in data ? data.posts : [];
			if (!posts.length) return empty(editing, 'No published posts to show');
			return (
				<>
					<Heading>{block.heading}</Heading>
					<PostCards posts={posts} columns={block.columns} />
				</>
			);
		}
		case 'catalog': {
			const items = data && 'items' in data ? data.items : [];
			if (items.length === 0) return empty(editing, block.item_ids.length === 0 ? 'Choose the items to list.' : 'None of the chosen items is on offer.');

			return (
				<>
					<Heading>{block.heading}</Heading>
					<CatalogCards block={block} items={items} editing={editing} />
				</>
			);
		}
		case 'album':
		case 'downloads': {
			const collection = data && 'collection' in data ? data.collection : null;
			if (!collection?.items.length) {
				return empty(editing, block.type === 'album' ? 'Choose a published album with pictures' : 'Choose a published download collection with files');
			}
			return (
				<>
					<Heading>{block.heading || collection.title}</Heading>
					{block.type === 'album' ? (
						<AlbumPictures items={collection.items} columns={block.columns} lightbox={block.lightbox} editing={editing} />
					) : (
						<DownloadList items={collection.items} />
					)}
				</>
			);
		}
		case 'hero':
			return <Hero block={block} />;
		case 'separator':
			return <Separator block={block} />;
		case 'milestones':
			return <Milestones block={block} />;
		case 'carousel': {
			const slides = block.items.filter((item) => item.imageUrl || item.title.trim());
			return slides.length ? <SlideCarousel block={{ ...block, items: slides }} editing={editing} /> : empty(editing, 'Carousel without slides');
		}
		case 'card-carousel': {
			const cards = block.items.filter((item) => item.imageUrl || item.title.trim());
			if (!cards.length) return empty(editing, 'Card carousel without cards');
			return (
				<>
					<Heading>{block.heading}</Heading>
					<CardCarousel block={{ ...block, items: cards }} editing={editing} />
				</>
			);
		}
		case 'gallery': {
			const images = block.items.filter((item) => item.url);
			if (!images.length) return empty(editing, 'Gallery without images');
			return (
				<>
					<Heading>{block.heading}</Heading>
					<Gallery block={{ ...block, items: images }} editing={editing} />
				</>
			);
		}
	}
}
