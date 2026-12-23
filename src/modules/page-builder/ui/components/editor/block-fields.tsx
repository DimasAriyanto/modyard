'use client';

import { AlignCenter, ArrowDown, ArrowUp, Columns2, Image as ImageIcon, Layers, LayoutDashboard, LayoutGrid, LayoutTemplate, RectangleHorizontal, RectangleVertical, Square, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { DOWNLOAD_LAYOUTS, GALLERY_GAPS, POST_LIST_VIEWS, POST_VARIANTS, SLIDE_POSITIONS, SLIDE_TEXT_ORDERS, type TPageBlock } from '@/modules/page-builder/contracts';
import { useCategories, useCollections } from '@/modules/page-builder/ui/hooks/use-content';
import { useCatalogSources } from '@/modules/page-builder/ui/hooks/use-page';
import { ChoiceField } from './choice-field';
import { TEXT_ALIGNMENTS } from './item-choices';
import { PreviewField, type TPreviewOption } from './preview-field';
import { ImageField, ItemsField, SwitchField, TextField } from './fields';

const HEIGHTS: [string, string][] = [['240', 'Short'], ['420', 'Medium'], ['560', 'Tall'], ['720', 'Huge']];
const choices = (values: string[]): [string, string][] => values.map((value) => [value, value.charAt(0).toUpperCase() + value.slice(1)]);

type TBlockOf<T extends TPageBlock['type']> = Extract<TPageBlock, { type: T }>;

const COLUMNS: [string, string][] = [['2', '2'], ['3', '3'], ['4', '4']];

const HERO_LAYOUTS: TPreviewOption[] = [
	{ value: 'center', name: 'Centered', icon: AlignCenter },
	{ value: 'split', name: 'Text beside image', icon: Columns2 },
	{ value: 'overlay', name: 'Text on image', icon: Layers },
];
const GALLERY_LAYOUTS: TPreviewOption[] = [
	{ value: 'grid', name: 'Grid', icon: LayoutGrid },
	{ value: 'featured', name: 'Featured', icon: LayoutTemplate },
	{ value: 'masonry', name: 'Masonry', icon: LayoutDashboard },
];
const PICTURE_SHAPES: TPreviewOption[] = [
	{ value: 'square', name: 'Square', icon: Square },
	{ value: 'landscape', name: 'Landscape', icon: RectangleHorizontal },
	{ value: 'portrait', name: 'Portrait', icon: RectangleVertical },
	{ value: 'original', name: 'Original', icon: ImageIcon },
];
// A Select cannot hold an empty value
const NONE = 'none';

/** How the posts of a block look: shared by the blocks that list posts */
function PostLookFields({ block, onChange }: { block: TBlockOf<'latest-posts' | 'related-posts'>; onChange: (block: TPageBlock) => void }) {
	return (
		<>
			<ChoiceField buttons label="Look" value={block.variant ?? 'grid'} options={[['grid', 'Grid'], ['featured', 'Featured'], ['list', 'List']]} onChange={(v) => onChange({ ...block, variant: v as (typeof POST_VARIANTS)[number] })} />
			{(block.variant ?? 'grid') !== 'list' && <ChoiceField buttons label="Columns" value={String(block.columns)} options={COLUMNS} onChange={(v) => onChange({ ...block, columns: Number(v) })} />}
			<SwitchField label="Show the picture" checked={block.showCover ?? true} onChange={(showCover) => onChange({ ...block, showCover })} />
			<SwitchField label="Show the category" checked={block.showCategory ?? true} onChange={(showCategory) => onChange({ ...block, showCategory })} />
			<SwitchField label="Show the date" checked={block.showDate ?? true} onChange={(showDate) => onChange({ ...block, showDate })} />
			<SwitchField label="Show the summary" checked={block.showSummary ?? true} onChange={(showSummary) => onChange({ ...block, showSummary })} />
		</>
	);
}

function RelatedPostsFields({ block, onChange }: { block: TBlockOf<'related-posts'>; onChange: (block: TPageBlock) => void }) {
	return (
		<>
			<TextField label="Heading" value={block.heading} onChange={(heading) => onChange({ ...block, heading })} />
			<p className="text-muted-foreground text-xs">Shows posts of the same category as the post it is on. On other pages it shows nothing.</p>
			<ChoiceField label="Number of posts" value={String(block.limit)} options={['1', '2', '3', '4', '6'].map((v) => [v, v])} onChange={(v) => onChange({ ...block, limit: Number(v) })} />
			<PostLookFields block={block} onChange={onChange} />
		</>
	);
}

function PostListFields({ block, onChange }: { block: TBlockOf<'post-list'>; onChange: (block: TPageBlock) => void }) {
	return (
		<>
			<TextField label="Heading" value={block.heading} onChange={(heading) => onChange({ ...block, heading })} />
			<ChoiceField buttons label="Look" value={block.view ?? 'grid'} options={[['grid', 'Cards'], ['cards', 'Rows'], ['compact', 'Titles']]} onChange={(v) => onChange({ ...block, view: v as (typeof POST_LIST_VIEWS)[number] })} />
			{(block.view ?? 'grid') === 'grid' && <ChoiceField buttons label="Columns" value={String(block.columns)} options={COLUMNS} onChange={(v) => onChange({ ...block, columns: Number(v) })} />}
			<ChoiceField label="Posts on a page" value={String(block.perPage)} options={['3', '6', '9', '12', '18', '24'].map((v) => [v, v])} onChange={(v) => onChange({ ...block, perPage: Number(v) })} />
			<SwitchField label="Search box" checked={block.showSearch ?? true} onChange={(showSearch) => onChange({ ...block, showSearch })} />
			<SwitchField label="Category filter" checked={block.showCategories ?? true} onChange={(showCategories) => onChange({ ...block, showCategories })} />
			<SwitchField label="Choice of order" checked={block.showSort ?? false} onChange={(showSort) => onChange({ ...block, showSort })} />
			<p className="text-muted-foreground text-xs">A page can hold one post list. The search and the page are kept in the address, so they can be shared.</p>
		</>
	);
}

function SearchFields({ block, onChange }: { block: TBlockOf<'search'>; onChange: (block: TPageBlock) => void }) {
	return (
		<>
			<TextField label="Heading" value={block.heading} onChange={(heading) => onChange({ ...block, heading })} />
			<TextField label="Hint in the box" value={block.placeholder ?? ''} onChange={(placeholder) => onChange({ ...block, placeholder })} hint="Left blank, it says Search in the visitor's language." />
			<ChoiceField label="Results on a page" value={String(block.perPage)} options={['5', '10', '15', '20'].map((v) => [v, v])} onChange={(v) => onChange({ ...block, perPage: Number(v) })} />
			<p className="text-muted-foreground text-xs">Looks in the words of every published page and post in the visitor&apos;s language. What was typed is kept in the address, so a search can be shared. A page can hold one search box, and not together with a post list.</p>
		</>
	);
}

function LatestPostsFields({ block, onChange }: { block: TBlockOf<'latest-posts'>; onChange: (block: TPageBlock) => void }) {
	const { data } = useCategories();
	const options: [string, string][] = (data?.data ?? []).map((category) => [category.id, `${category.name} (${category.locale.toUpperCase()})`]);

	return (
		<>
			<TextField label="Heading" value={block.heading} onChange={(heading) => onChange({ ...block, heading })} />
			<ChoiceField label="Category" empty={options.length === 0 ? 'No categories yet.' : undefined} value={block.category_id || NONE} options={[[NONE, 'All categories'], ...options]} onChange={(v) => onChange({ ...block, category_id: v === NONE ? '' : v })} />
			<ChoiceField label="Number of posts" value={String(block.limit)} options={['1', '2', '3', '4', '6', '8', '9', '12'].map((v) => [v, v])} onChange={(v) => onChange({ ...block, limit: Number(v) })} />
			<PostLookFields block={block} onChange={onChange} />
			<TextField label="Link to all posts" value={block.moreLabel ?? ''} onChange={(moreLabel) => onChange({ ...block, moreLabel })} hint="Words of the link under the posts. Left blank, there is no link." />
			{block.moreLabel && <TextField label="Where it leads" value={block.moreUrl ?? ''} onChange={(moreUrl) => onChange({ ...block, moreUrl })} hint="Left blank, it leads to the list of posts." />}
		</>
	);
}

/** The space between pictures and how many are shown; shared by the gallery and the album */
function GapFields({ block, onChange }: { block: TBlockOf<'gallery' | 'album'>; onChange: (block: TPageBlock) => void }) {
	return (
		<>
			<ChoiceField buttons label="Space between" value={block.gap ?? 'md'} options={[['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large']]} onChange={(v) => onChange({ ...block, gap: v as (typeof GALLERY_GAPS)[number] })} />
			<ChoiceField label="Show at most" value={String(block.limit ?? 0)} options={[['0', 'All of them'], ...['3', '6', '9', '12', '24'].map((v): [string, string] => [v, `${v} pictures`])]} onChange={(v) => onChange({ ...block, limit: Number(v) || undefined })} />
		</>
	);
}

function CollectionFields({ block, onChange }: { block: TBlockOf<'album' | 'downloads'>; onChange: (block: TPageBlock) => void }) {
	const isAlbum = block.type === 'album';
	const { data } = useCollections(isAlbum ? 'albums' : 'downloads', { limit: 100, status: 'published' });
	const chosen = isAlbum ? block.album_id : block.collection_id;
	const options: [string, string][] = (data?.data ?? [])
		.flatMap((item) => item.translations)
		.filter((item) => item.status === 'published')
		.map((item) => [item.id, `${item.title} (${item.locale.toUpperCase()})`]);

	const choose = (value: string) => {
		const id = value === NONE ? '' : value;
		onChange(block.type === 'album' ? { ...block, album_id: id } : { ...block, collection_id: id });
	};

	return (
		<>
			<ChoiceField label={isAlbum ? 'Album' : 'Download collection'} empty={options.length === 0 ? (isAlbum ? 'No published album yet.' : 'No published download collection yet.') : undefined} value={chosen || NONE} options={[[NONE, 'Choose one'], ...options]} onChange={choose} />
			<p className="text-muted-foreground text-xs">Only published ones are listed.</p>
			<TextField label="Heading" value={block.heading} onChange={(heading) => onChange({ ...block, heading })} hint="Left blank, the title is used." />
			{block.type === 'album' && (
				<>
					<ChoiceField buttons label="Columns" value={String(block.columns)} options={COLUMNS} onChange={(v) => onChange({ ...block, columns: Number(v) })} />
					<SwitchField label="Enlarge on click" checked={block.lightbox} onChange={(lightbox) => onChange({ ...block, lightbox })} />
					<GapFields block={block} onChange={(next) => onChange(next)} />
				</>
			)}
			{block.type === 'downloads' && (
				<>
					<ChoiceField buttons label="Layout" value={block.layout ?? 'list'} options={[['list', 'List'], ['grid', 'Boxes']]} onChange={(v) => onChange({ ...block, layout: v as (typeof DOWNLOAD_LAYOUTS)[number] })} />
					<TextField label="Button words" value={block.buttonLabel ?? ''} onChange={(buttonLabel) => onChange({ ...block, buttonLabel })} hint="Left blank, the button says Download." />
					<SwitchField label="Show the size" checked={block.showSize ?? true} onChange={(showSize) => onChange({ ...block, showSize })} />
					<SwitchField label="Show the kind of file" checked={block.showType ?? false} onChange={(showType) => onChange({ ...block, showType })} />
				</>
			)}
		</>
	);
}

/** The settings and content of a block section */
function CatalogFields({ block, onChange }: { block: TBlockOf<'catalog'>; onChange: (block: TPageBlock) => void }) {
	const { data, isLoading, isError } = useCatalogSources();
	const sources = data?.data ?? [];
	const items = sources.find((source) => source.key === block.source)?.items ?? [];
	const set = (changes: Partial<TBlockOf<'catalog'>>) => onChange({ ...block, ...changes });
	const move = (index: number, by: -1 | 1) => {
		const ids = [...block.item_ids];
		[ids[index], ids[index + by]] = [ids[index + by], ids[index]];
		set({ item_ids: ids });
	};
	const free = items.filter((item) => !block.item_ids.includes(item.id));

	return (
		<>
			<TextField label="Heading" value={block.heading} onChange={(heading) => set({ heading })} />
			{sources.length > 1 && <ChoiceField label="List from" value={block.source} options={sources.map((source) => [source.key, source.label])} onChange={(source) => set({ source, item_ids: [] })} />}
			<div className="grid gap-2">
				<p className="text-sm font-medium">Items</p>
				{isLoading && <p className="text-sm text-muted-foreground">Loading items…</p>}
				{isError && <p className="text-sm text-destructive">The items failed to load.</p>}
				{!isLoading && !isError && items.length === 0 && <p className="text-sm text-muted-foreground">Nothing to list yet. Add active items first.</p>}
				{block.item_ids.map((itemId, index) => {
					const label = items.find((item) => item.id === itemId)?.label ?? 'Item no longer on offer';

					return (
						<div key={itemId} className="flex items-center gap-1 rounded-md border pl-2">
							<span className="min-w-0 flex-1 truncate text-sm">{label}</span>
							<Button variant="ghost" size="sm" className="size-7 p-0" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${label} up`}>
								<ArrowUp className="size-4" />
							</Button>
							<Button variant="ghost" size="sm" className="size-7 p-0" disabled={index === block.item_ids.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${label} down`}>
								<ArrowDown className="size-4" />
							</Button>
							<Button variant="ghost" size="sm" className="size-7 p-0" onClick={() => set({ item_ids: block.item_ids.filter((other) => other !== itemId) })} aria-label={`Remove ${label}`}>
								<X className="size-4" />
							</Button>
						</div>
					);
				})}
				{free.length > 0 && block.item_ids.length < 24 && (
					<SearchableSelect
						options={free.map((item) => ({ value: item.id, label: item.label }))}
						value=""
						onValueChange={(itemId) => itemId && set({ item_ids: [...block.item_ids, itemId] })}
						placeholder="Add an item…"
						searchPlaceholder="Search"
						className="h-9"
					/>
				)}
			</div>
			<ChoiceField buttons label="Columns" value={String(block.columns)} options={COLUMNS} onChange={(v) => set({ columns: Number(v) })} />
			<SwitchField label="Show prices" checked={block.showPrice} onChange={(showPrice) => set({ showPrice })} />
			<SwitchField label="Cards open the item's page" checked={block.detail} onChange={(detail) => set({ detail })} />
			<TextField label="Button label" value={block.buttonLabel} onChange={(buttonLabel) => set({ buttonLabel })} hint="Leave empty for no button. On the item's page it also becomes a button, and a form there can fill in the item's name." />
			<TextField label="Button link" value={block.buttonUrl} onChange={(buttonUrl) => set({ buttonUrl })} hint="For example /contact, a page with a form." />
		</>
	);
}

export function BlockFields({ block, onChange }: { block: TPageBlock; onChange: (block: TPageBlock) => void }) {
	// Each case narrows `block`, so the patch is checked against that type
	const patch = <T extends TPageBlock>(target: T, changes: Partial<T>) => onChange({ ...target, ...changes });

	switch (block.type) {
		case 'hero':
			return (
				<>
					<PreviewField label="Layout" value={block.layout} options={HERO_LAYOUTS} onChange={(v) => patch(block, { layout: v as typeof block.layout })} />
					<ChoiceField buttons label="Height" value={String(block.minHeight)} options={HEIGHTS} onChange={(v) => patch(block, { minHeight: Number(v) })} />
					<TextField label="Small text above" value={block.eyebrow} onChange={(eyebrow) => patch(block, { eyebrow })} />
					<TextField label="Heading" value={block.heading} onChange={(heading) => patch(block, { heading })} />
					<TextField label="Underlined words" value={block.highlight} onChange={(highlight) => patch(block, { highlight })} />
					<TextField label="Description" rows={4} value={block.description} onChange={(description) => patch(block, { description })} />
					<TextField label="Button label" value={block.primaryLabel} onChange={(primaryLabel) => patch(block, { primaryLabel })} />
					<TextField label="Button link" value={block.primaryUrl} onChange={(primaryUrl) => patch(block, { primaryUrl })} />
					<TextField label="Second button label" value={block.secondaryLabel} onChange={(secondaryLabel) => patch(block, { secondaryLabel })} />
					<TextField label="Second button link" value={block.secondaryUrl} onChange={(secondaryUrl) => patch(block, { secondaryUrl })} />
					<ImageField value={block.imageUrl} onChange={(imageUrl) => patch(block, { imageUrl })} />
					<TextField label="Image description" value={block.imageAlt} onChange={(imageAlt) => patch(block, { imageAlt })} />
				</>
			);
		case 'carousel':
			return (
				<>
					<ChoiceField buttons label="Height" value={String(block.minHeight)} options={HEIGHTS} onChange={(v) => patch(block, { minHeight: Number(v) })} />
					<ChoiceField buttons label="Autoplay (seconds per slide)" value={String(block.autoplay)} options={[['0', 'Off'], ['3', '3'], ['5', '5'], ['8', '8']]} onChange={(v) => patch(block, { autoplay: Number(v) })} />
					<SwitchField label="Arrows" checked={block.showArrows} onChange={(showArrows) => patch(block, { showArrows })} />
					<SwitchField label="Dots" checked={block.showDots} onChange={(showDots) => patch(block, { showDots })} />
					<ChoiceField buttons label="Words on the slide" value={block.contentPosition ?? 'center'} options={[['left', 'Left'], ['center', 'Middle'], ['right', 'Right'], ['bottom', 'Bottom']]} onChange={(v) => patch(block, { contentPosition: v as (typeof SLIDE_POSITIONS)[number] })} />
					<ChoiceField buttons label="Small text" value={block.textOrder ?? 'subtitle-first'} options={[['subtitle-first', 'Above the title'], ['title-first', 'Under the title']]} onChange={(v) => patch(block, { textOrder: v as (typeof SLIDE_TEXT_ORDERS)[number] })} />
					<ItemsField
						noun="slide"
						items={block.items.map((item) => ({ ...item, secondaryLabel: item.secondaryLabel ?? '', secondaryUrl: item.secondaryUrl ?? '' }))}
						fields={[
							{ key: 'imageUrl', label: 'Image', kind: 'image' },
							{ key: 'imageAlt', label: 'Image description' },
							{ key: 'subtitle', label: 'Small text above' },
							{ key: 'title', label: 'Title' },
							{ key: 'text', label: 'Text', kind: 'textarea' },
							{ key: 'linkLabel', label: 'Button label' },
							{ key: 'linkUrl', label: 'Button link' },
							{ key: 'secondaryLabel', label: 'Second button label' },
							{ key: 'secondaryUrl', label: 'Second button link' },
						]}
						blank={{ imageUrl: '', imageAlt: '', subtitle: '', title: '', text: '', linkLabel: '', linkUrl: '', secondaryLabel: '', secondaryUrl: '' }}
						max={20}
						onChange={(items) => patch(block, { items })}
					/>
				</>
			);
		case 'card-carousel':
			return (
				<>
					<TextField label="Heading" value={block.heading} onChange={(heading) => patch(block, { heading })} />
					<ChoiceField buttons label="Cards per view on desktop" value={String(block.perView)} options={[['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]} onChange={(v) => patch(block, { perView: Number(v) })} />
					<ChoiceField buttons label="Space between" value={block.gap ?? 'md'} options={[['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large']]} onChange={(v) => patch(block, { gap: v as (typeof GALLERY_GAPS)[number] })} />
					<ChoiceField label="Move on by itself" value={String(block.autoplay ?? 0)} options={[['0', 'Never'], ...['3', '5', '8', '10'].map((v): [string, string] => [v, `Every ${v} seconds`])]} onChange={(v) => patch(block, { autoplay: Number(v) })} />
					<SwitchField label="Go round again after the last" checked={block.loop ?? false} onChange={(loop) => patch(block, { loop })} />
					<SwitchField label="Arrows" checked={block.showArrows ?? true} onChange={(showArrows) => patch(block, { showArrows })} />
					<SwitchField label="Dots" checked={block.showDots ?? false} onChange={(showDots) => patch(block, { showDots })} />
					<ItemsField
						noun="card"
						items={block.items}
						fields={[
							{ key: 'imageUrl', label: 'Image', kind: 'image' },
							{ key: 'title', label: 'Title' },
							{ key: 'text', label: 'Text', kind: 'textarea' },
							{ key: 'linkUrl', label: 'Link' },
							{ key: 'linkLabel', label: 'Link label' },
						]}
						blank={{ imageUrl: '', title: '', text: '', linkUrl: '', linkLabel: '' }}
						max={30}
						onChange={(items) => patch(block, { items })}
					/>
				</>
			);
		case 'gallery':
			return (
				<>
					<TextField label="Heading" value={block.heading} onChange={(heading) => patch(block, { heading })} />
					<PreviewField label="Layout" value={block.layout} options={GALLERY_LAYOUTS} onChange={(v) => patch(block, { layout: v as typeof block.layout })} />
					<ChoiceField buttons label="Columns" value={String(block.columns)} options={[['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]} onChange={(v) => patch(block, { columns: Number(v) })} />
					<PreviewField label="Picture shape" value={block.aspect} options={PICTURE_SHAPES} onChange={(v) => patch(block, { aspect: v as typeof block.aspect })} />
					<SwitchField label="Captions" checked={block.showCaptions} onChange={(showCaptions) => patch(block, { showCaptions })} />
					<SwitchField label="Descriptions" checked={block.showDescriptions ?? false} onChange={(showDescriptions) => patch(block, { showDescriptions })} />
					<GapFields block={block} onChange={onChange} />
					<SwitchField label="Enlarge on click" checked={block.lightbox} onChange={(lightbox) => patch(block, { lightbox })} />
					<ItemsField
						noun="image"
						items={block.items.map((item) => ({ ...item, description: item.description ?? '' }))}
						fields={[{ key: 'url', label: 'Image', kind: 'image' }, { key: 'alt', label: 'Alternative text' }, { key: 'caption', label: 'Caption' }, { key: 'description', label: 'Description', kind: 'textarea' }]}
						blank={{ url: '', alt: '', caption: '', description: '' }}
						max={60}
						onChange={(items) => patch(block, { items })}
					/>
				</>
			);
		case 'latest-posts':
			return <LatestPostsFields block={block} onChange={onChange} />;
		case 'post-list':
			return <PostListFields block={block} onChange={onChange} />;
		case 'search':
			return <SearchFields block={block} onChange={onChange} />;
		case 'related-posts':
			return <RelatedPostsFields block={block} onChange={onChange} />;
		case 'album':
		case 'downloads':
			return <CollectionFields block={block} onChange={onChange} />;
		case 'catalog':
			return <CatalogFields block={block} onChange={onChange} />;
		case 'milestones':
			return (
				<>
					<TextField label="Heading" value={block.heading} onChange={(heading) => patch(block, { heading })} />
					<ChoiceField buttons label="Layout" value={block.variant} options={choices(['timeline', 'cards'])} onChange={(v) => patch(block, { variant: v as typeof block.variant })} />
					<ItemsField
						noun="milestone"
						items={block.items}
						fields={[{ key: 'period', label: 'Period' }, { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', kind: 'textarea' }]}
						blank={{ period: '', title: '', text: '' }}
						max={50}
						onChange={(items) => patch(block, { items })}
					/>
				</>
			);
		case 'separator':
			return (
				<>
					<TextField label="Label" value={block.label} onChange={(label) => patch(block, { label })} />
					<ChoiceField buttons label="Line" value={block.line} options={choices(['solid', 'dashed', 'dotted'])} onChange={(v) => patch(block, { line: v as typeof block.line })} />
					<ChoiceField buttons label="Label position" value={block.align} options={TEXT_ALIGNMENTS} onChange={(v) => patch(block, { align: v as typeof block.align })} />
				</>
			);
	}
}
