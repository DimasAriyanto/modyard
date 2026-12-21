'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Search, SearchX } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/libs/utils';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import type { TPageSection } from '@/modules/page-builder/contracts';
import { buildPageTemplate, PAGE_TEMPLATE_CATEGORIES, PAGE_TEMPLATES, SECTION_TEMPLATES, TEMPLATE_CATEGORIES } from '@/modules/page-builder/ui/templates';

/** A template is drawn as a wide screen and shrunk to the card, so the card shows the real section */
const SCREEN_WIDTH = 1200;

/** What the gallery shows: a name in a category, and what it makes (a section, or all the sections of a page) */
type TGalleryItem = { id: string; name: string; category: string; build: () => TPageSection[] };

/** The real section, drawn only once the card scrolls into view */
function Preview({ item, maxHeight }: { item: TGalleryItem; maxHeight: number }) {
	const box = useRef<HTMLDivElement>(null);
	const screen = useRef<HTMLDivElement>(null);
	const [seen, setSeen] = useState(false);
	const [scale, setScale] = useState(0.3);
	const [height, setHeight] = useState(0);
	const document = useMemo(() => ({ sections: item.build() }), [item]);

	useEffect(() => {
		const element = box.current;
		if (!element) return;

		const resize = new ResizeObserver(() => setScale(element.clientWidth / SCREEN_WIDTH));
		const view = new IntersectionObserver(([entry]) => entry?.isIntersecting && setSeen(true), { rootMargin: '200px' });
		resize.observe(element);
		view.observe(element);

		return () => {
			resize.disconnect();
			view.disconnect();
		};
	}, []);

	useEffect(() => {
		const element = screen.current;
		if (!element) return;

		const resize = new ResizeObserver(() => setHeight(element.offsetHeight));
		resize.observe(element);

		return () => resize.disconnect();
	}, [seen]);

	return (
		<div ref={box} className="bg-background text-foreground relative w-full overflow-hidden" style={{ height: seen ? Math.min(height * scale, maxHeight) : 160 }} aria-hidden>
			{seen && (
				<div ref={screen} inert className="pointer-events-none absolute top-0 left-0 origin-top-left" style={{ width: SCREEN_WIDTH, transform: `scale(${scale})` }}>
					<PageRenderer document={document} />
				</div>
			)}
		</div>
	);
}

const SIDE_BUTTON = 'flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm whitespace-nowrap transition-colors';

type TGalleryProps = {
	open: boolean;
	title: string;
	description: string;
	categories: readonly (readonly [string, string])[];
	items: TGalleryItem[];
	/** Offers a first choice that starts from nothing, which picks `null` */
	blank?: string;
	/** The tallest a preview may be drawn, in pixels */
	maxHeight: number;
	onPick: (id: string | null) => void;
	onClose: () => void;
};

/** A gallery of ready-made things to start from, with the categories on the side. Picking one closes it */
function TemplateGallery({ open, title, description, categories, items, blank, maxHeight, onPick, onClose }: TGalleryProps) {
	const [category, setCategory] = useState('all');
	const [query, setQuery] = useState('');
	const search = query.trim().toLowerCase();
	// Searching looks through every category
	const shown = items.filter((item) => (search ? item.name.toLowerCase().includes(search) : category === 'all' || item.category === category));
	const count = (id: string) => items.filter((item) => item.category === id).length;
	const pick = (id: string | null) => {
		onPick(id);
		onClose();
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent className="flex h-[80vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
				<DialogHeader className="border-b px-6 py-4">
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<div className="flex min-h-0 flex-1 flex-col md:flex-row">
					<nav aria-label="Categories" className="flex shrink-0 flex-col gap-2 border-b p-3 md:w-56 md:border-r md:border-b-0">
						{blank && (
							<button type="button" onClick={() => pick(null)} className={cn(SIDE_BUTTON, 'hover:bg-accent justify-start gap-2 border font-medium')}>
								<Plus className="size-4" />
								{blank}
							</button>
						)}
						<div className="relative">
							<Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
							<Input placeholder="Search templates" aria-label="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
						</div>
						<div className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
							{[['all', 'All', items.length] as const, ...categories.map(([id, label]) => [id, label, count(id)] as const)].map(([id, label, total]) => (
								<button
									key={id}
									type="button"
									aria-current={!search && category === id ? 'true' : undefined}
									onClick={() => {
										setQuery('');
										setCategory(id);
									}}
									className={cn(SIDE_BUTTON, 'hover:bg-accent', !search && category === id && 'bg-accent font-medium')}
								>
									{label}
									<span className="text-muted-foreground text-xs">{total}</span>
								</button>
							))}
						</div>
					</nav>
					<div className="min-h-0 flex-1 overflow-y-auto p-4">
						{shown.length === 0 ? (
							<div className="text-muted-foreground flex min-h-40 flex-col items-center justify-center gap-2 rounded-md border border-dashed text-sm">
								<SearchX className="size-5" />
								No template matches “{query}”.
							</div>
						) : (
							<div className="grid gap-4 lg:grid-cols-2">
								{shown.map((item) => (
									<button key={item.id} type="button" onClick={() => pick(item.id)} className="group grid content-start gap-2 text-left outline-none">
										<span className="border-border group-hover:border-primary/60 group-focus-visible:ring-ring/50 block overflow-hidden rounded-md border transition-colors group-focus-visible:ring-3">
											<Preview item={item} maxHeight={maxHeight} />
										</span>
										<span className="text-muted-foreground group-hover:text-foreground px-0.5 text-sm">{item.name}</span>
									</button>
								))}
							</div>
						)}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

const SECTION_ITEMS: TGalleryItem[] = SECTION_TEMPLATES.map((template) => ({ id: template.id, name: template.name, category: template.category, build: () => [template.build()] }));
const PAGE_ITEMS: TGalleryItem[] = PAGE_TEMPLATES.map((template) => ({ id: template.id, name: template.name, category: template.category, build: () => buildPageTemplate(template.id).sections }));

/** Ready-made sections to add to the page being edited */
export function TemplateDialog({ open, onPick, onClose }: { open: boolean; onPick: (templateId: string) => void; onClose: () => void }) {
	return (
		<TemplateGallery
			open={open}
			title="Templates"
			description="Pick a ready-made section. It is added to the page, and every word and picture can be changed."
			categories={TEMPLATE_CATEGORIES}
			items={SECTION_ITEMS}
			maxHeight={340}
			onPick={(id) => id && onPick(id)}
			onClose={onClose}
		/>
	);
}

/** Ready-made pages to start a new page from. `null` is picked for a blank page */
export function PageTemplateDialog({ open, onPick, onClose }: { open: boolean; onPick: (templateId: string | null) => void; onClose: () => void }) {
	return (
		<TemplateGallery
			open={open}
			title="Add a page"
			description="Start from a ready-made page, or from a blank one. Every word and picture can be changed."
			categories={PAGE_TEMPLATE_CATEGORIES}
			items={PAGE_ITEMS}
			blank="Blank page"
			maxHeight={520}
			onPick={onPick}
			onClose={onClose}
		/>
	);
}
