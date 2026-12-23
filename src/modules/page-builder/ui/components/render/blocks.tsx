/** Sections that lay themselves out. Carousels and the gallery lightbox need the browser */
import { cn } from '@/libs/utils';
import type { TBlockData, TPageBlock } from '@/modules/page-builder/contracts';
import { CardCarousel, SlideCarousel } from './carousels';
import { CatalogCards } from './catalog';
import { AlbumPictures, DownloadList, PostCards } from './content';
import { Gallery } from './gallery';
import { PostList } from './post-list';
import { SearchBox } from './search-box';
import type { TInlineEdit } from './elements';
import { InlineText } from './inline-text';
import { AddItem, focusOf, ItemTools } from './item-controls';
import { plain } from './plain-text';
import { ButtonLink, Picture } from './parts';

type TBlockOf<T extends TPageBlock['type']> = Extract<TPageBlock, { type: T }>;

const HEADING = 'mb-6 text-center text-2xl font-bold tracking-tight @2xl:text-3xl';

/** `placeholder` is what an empty heading shows on the canvas, where it can be typed into */
const Heading = ({ children, inline, placeholder = 'Heading' }: { children: string; inline?: TInlineEdit; placeholder?: string }) =>
	inline ? (
		<InlineText as="h2" single value={children} placeholder={placeholder} active={inline.active} onCommit={(text) => inline.onText('heading', text)} className={HEADING} />
	) : children ? (
		<h2 className={HEADING}>{plain(children)}</h2>
	) : null;

const empty = (editing: boolean, label: string) =>
	editing ? <div className="rounded-md border border-dashed border-current/30 p-6 text-center text-sm opacity-60">{label}</div> : null;

function Hero({ block, inline }: { block: TBlockOf<'hero'>; inline?: TInlineEdit }) {
	const typed = (path: string, value: string, placeholder: string, extra?: { single?: boolean; className?: string; as?: 'p' | 'span' }) => (
		<InlineText as={extra?.as ?? 'p'} single={extra?.single ?? true} value={value} placeholder={placeholder} active={inline!.active} onCommit={(text) => inline!.onText(path, text)} className={extra?.className} />
	);
	const overlay = block.layout === 'overlay' && !!block.imageUrl;
	const split = block.layout === 'split';

	const text = (
		<div className={cn('flex flex-col gap-4', split ? 'items-start text-left' : 'mx-auto max-w-3xl items-center text-center')}>
			{inline ? (
				<>
					{(block.eyebrow || inline.active) && typed('eyebrow', block.eyebrow, 'Eyebrow', { className: 'text-sm font-semibold tracking-wide uppercase opacity-70' })}
					<h1 className="text-3xl font-bold tracking-tight @2xl:text-5xl">
						{typed('heading', block.heading, 'Heading', { as: 'span' })}{' '}
						{(block.highlight || inline.active) && typed('highlight', block.highlight, 'Highlight', { as: 'span', className: 'underline decoration-4 underline-offset-8' })}
					</h1>
					{typed('description', block.description, 'Description', { single: false, className: 'text-base whitespace-pre-line opacity-90 @2xl:text-lg' })}
					{(block.primaryLabel || block.secondaryLabel || inline.active) && (
						<div className="mt-2 flex flex-wrap justify-center gap-3">
							{(block.primaryLabel || inline.active) && (
								<ButtonLink label={block.primaryLabel} url={block.primaryUrl}>
									{typed('primaryLabel', block.primaryLabel, 'Button', { as: 'span' })}
								</ButtonLink>
							)}
							{(block.secondaryLabel || inline.active) && (
								<ButtonLink label={block.secondaryLabel} url={block.secondaryUrl} variant="outline">
									{typed('secondaryLabel', block.secondaryLabel, 'Second button', { as: 'span' })}
								</ButtonLink>
							)}
						</div>
					)}
				</>
			) : (
				<>
					{block.eyebrow && <p className="text-sm font-semibold tracking-wide uppercase opacity-70">{plain(block.eyebrow)}</p>}
					<h1 className="text-3xl font-bold tracking-tight @2xl:text-5xl">
						{plain(block.heading)} {block.highlight && <span className="underline decoration-4 underline-offset-8">{plain(block.highlight)}</span>}
					</h1>
					{block.description && <p className="text-base whitespace-pre-line opacity-90 @2xl:text-lg">{plain(block.description)}</p>}
					{(block.primaryLabel || block.secondaryLabel) && (
						<div className="mt-2 flex flex-wrap justify-center gap-3">
							{block.primaryLabel && <ButtonLink label={block.primaryLabel} url={block.primaryUrl} />}
							{block.secondaryLabel && <ButtonLink label={block.secondaryLabel} url={block.secondaryUrl} variant="outline" />}
						</div>
					)}
				</>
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

function Separator({ block, inline }: { block: TBlockOf<'separator'>; inline?: TInlineEdit }) {
	const line = <span className={cn('h-0 flex-1 border-t border-current/20', { dashed: 'border-dashed', dotted: 'border-dotted', solid: '' }[block.line])} />;

	return (
		<div className="flex items-center gap-4" role="separator">
			{block.label || inline?.active ? (
				<>
					{block.align !== 'left' && line}
					{inline ? (
						<InlineText as="span" single value={block.label} placeholder="Label" active={inline.active} onCommit={(text) => inline.onText('label', text)} className="text-sm font-medium opacity-70" />
					) : (
						<span className="text-sm font-medium opacity-70">{plain(block.label)}</span>
					)}
					{block.align !== 'right' && line}
				</>
			) : (
				line
			)}
		</div>
	);
}

function Milestones({ block, inline }: { block: TBlockOf<'milestones'>; inline?: TInlineEdit }) {
	const entries = inline ? block.items : block.items.filter((item) => item.title.trim() || item.period.trim());
	const field = (index: number, name: 'period' | 'title' | 'text', value: string, placeholder: string, className: string, single = true) =>
		inline ? <InlineText as="p" single={single} value={value} placeholder={placeholder} {...(name === 'period' ? focusOf(inline.items, index) : {})} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.${name}`, text)} className={className} /> : null;

	return (
		<>
			<Heading inline={inline}>{block.heading}</Heading>
			{block.variant === 'timeline' ? (
				<ol className="mx-auto max-w-2xl border-l-2 border-current/20 text-left">
					{entries.map((item, index) => (
						<li key={index} className="relative pb-8 pl-6 last:pb-0">
							{inline && <ItemTools controls={inline.items} index={index} />}
							<span className="absolute top-1 -left-[7px] size-3 rounded-full bg-current" />
							{field(index, 'period', item.period, 'Period', 'text-sm font-semibold opacity-70') ?? <p className="text-sm font-semibold opacity-70">{plain(item.period)}</p>}
							{field(index, 'title', item.title, 'Title', 'text-lg font-semibold') ?? <p className="text-lg font-semibold">{plain(item.title)}</p>}
							{inline
								? (item.text || inline.active) && field(index, 'text', item.text, 'Description', 'mt-1 text-sm whitespace-pre-line opacity-80', false)
								: item.text && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{plain(item.text)}</p>}
						</li>
					))}
				</ol>
			) : (
				<ol className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
					{entries.map((item, index) => (
						<li key={index} className="relative rounded-lg border border-current/15 p-5">
							{inline && <ItemTools controls={inline.items} index={index} />}
							{field(index, 'period', item.period, 'Period', 'text-2xl font-bold') ?? <p className="text-2xl font-bold">{plain(item.period)}</p>}
							{field(index, 'title', item.title, 'Title', 'mt-2 font-semibold') ?? <p className="mt-2 font-semibold">{plain(item.title)}</p>}
							{inline
								? (item.text || inline.active) && field(index, 'text', item.text, 'Description', 'mt-1 text-sm whitespace-pre-line opacity-80', false)
								: item.text && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{plain(item.text)}</p>}
						</li>
					))}
				</ol>
			)}
			<AddItem controls={inline?.items} label="Add milestone" />
		</>
	);
}

/** `inline` is given on the editor canvas, where the texts of a block are typed in place */
export function BlockView({ block, editing, data, inline }: { block: TPageBlock; editing: boolean; data?: TBlockData[string]; inline?: TInlineEdit }) {
	switch (block.type) {
		case 'latest-posts': {
			const posts = data && 'posts' in data ? data.posts : [];
			if (!posts.length) return empty(editing, 'No published posts to show');
			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
					<PostCards posts={posts} columns={block.columns} look={block} />
					{block.moreLabel && (
						<div className="mt-6">
							<ButtonLink label={block.moreLabel} url={block.moreUrl || '/posts'} variant="outline" />
						</div>
					)}
				</>
			);
		}
		case 'post-list': {
			const listing = data && 'listing' in data ? data.listing : null;
			if (!listing?.posts.length) return empty(editing, 'No published posts to list');

			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
					<PostList block={block} data={listing} editing={editing} />
				</>
			);
		}
		case 'search':
			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
					<SearchBox block={block} editing={editing} />
				</>
			);
		case 'related-posts': {
			const posts = data && 'posts' in data ? data.posts : [];
			// Visitors of a page without a post get nothing; the editor says where it works
			if (!posts.length) return empty(editing, 'Shows posts of the same category on a post page');

			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
					<PostCards posts={posts} columns={block.columns} look={block} />
				</>
			);
		}
		case 'catalog': {
			const items = data && 'items' in data ? data.items : [];
			if (items.length === 0) return empty(editing, block.item_ids.length === 0 ? 'Choose the items to list.' : 'None of the chosen items is on offer.');

			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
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
					{inline ? <Heading inline={inline} placeholder={collection.title}>{block.heading}</Heading> : <Heading>{block.heading || collection.title}</Heading>}
					{block.type === 'album' ? (
						<AlbumPictures items={collection.items} columns={block.columns} lightbox={block.lightbox} editing={editing} gap={block.gap} limit={block.limit} />
					) : (
						<DownloadList items={collection.items} look={block} />
					)}
				</>
			);
		}
		case 'hero':
			return <Hero block={block} inline={inline} />;
		case 'separator':
			return <Separator block={block} inline={inline} />;
		case 'milestones':
			return <Milestones block={block} inline={inline} />;
		case 'carousel': {
			// On the canvas every slide is shown, so that a text is found by its place in the list
			const slides = inline ? block.items : block.items.filter((item) => item.imageUrl || item.title.trim());
			return slides.length ? <SlideCarousel block={{ ...block, items: slides }} editing={editing} inline={inline} /> : empty(editing, 'Carousel without slides');
		}
		case 'card-carousel': {
			const cards = inline ? block.items : block.items.filter((item) => item.imageUrl || item.title.trim());
			if (!cards.length) return empty(editing, 'Card carousel without cards');
			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
					<CardCarousel block={{ ...block, items: cards }} editing={editing} inline={inline} />
				</>
			);
		}
		case 'gallery': {
			const images = block.items.filter((item) => item.url);
			if (!images.length) return empty(editing, 'Gallery without images');
			return (
				<>
					<Heading inline={inline}>{block.heading}</Heading>
					<Gallery block={{ ...block, items: images }} editing={editing} />
				</>
			);
		}
	}
}
