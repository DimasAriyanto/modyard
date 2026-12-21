'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/libs/utils';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import { SECTION_TEMPLATES, TEMPLATE_CATEGORIES, type TSectionTemplate, type TTemplateCategory } from '@/modules/page-builder/ui/templates';

/** A template is drawn as a wide screen and shrunk to the card, so the card shows the real section */
const SCREEN_WIDTH = 1200;
const MAX_HEIGHT = 340;

/** The real section, drawn only once the card scrolls into view */
function Preview({ template }: { template: TSectionTemplate }) {
	const box = useRef<HTMLDivElement>(null);
	const screen = useRef<HTMLDivElement>(null);
	const [seen, setSeen] = useState(false);
	const [scale, setScale] = useState(0.3);
	const [height, setHeight] = useState(0);
	const document = useMemo(() => ({ sections: [template.build()] }), [template]);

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
		<div ref={box} className="bg-background text-foreground relative w-full overflow-hidden" style={{ height: seen ? Math.min(height * scale, MAX_HEIGHT) : 160 }} aria-hidden>
			{seen && (
				<div ref={screen} inert className="pointer-events-none absolute top-0 left-0 origin-top-left" style={{ width: SCREEN_WIDTH, transform: `scale(${scale})` }}>
					<PageRenderer document={document} />
				</div>
			)}
		</div>
	);
}

const SIDE_BUTTON = 'flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm whitespace-nowrap transition-colors';

type TProps = { open: boolean; onPick: (templateId: string) => void; onClose: () => void };

/** A gallery of ready-made sections, with the categories on the side. Picking one closes it */
export function TemplateDialog({ open, onPick, onClose }: TProps) {
	const [category, setCategory] = useState<TTemplateCategory | 'all'>('all');
	const [query, setQuery] = useState('');
	const search = query.trim().toLowerCase();
	// Searching looks through every category
	const shown = SECTION_TEMPLATES.filter((template) => (search ? template.name.toLowerCase().includes(search) : category === 'all' || template.category === category));
	const count = (id: TTemplateCategory) => SECTION_TEMPLATES.filter((template) => template.category === id).length;

	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent className="flex h-[80vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
				<DialogHeader className="border-b px-6 py-4">
					<DialogTitle>Templates</DialogTitle>
					<DialogDescription>Pick a ready-made section. It is added to the page, and every word and picture can be changed.</DialogDescription>
				</DialogHeader>
				<div className="flex min-h-0 flex-1 flex-col md:flex-row">
					<nav aria-label="Categories" className="flex shrink-0 flex-col gap-2 border-b p-3 md:w-56 md:border-r md:border-b-0">
						<div className="relative">
							<Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
							<Input placeholder="Search templates" aria-label="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
						</div>
						<div className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
							{[['all', 'All', SECTION_TEMPLATES.length] as const, ...TEMPLATE_CATEGORIES.map(([id, label]) => [id, label, count(id)] as const)].map(([id, label, total]) => (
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
								{shown.map((template) => (
									<button
										key={template.id}
										type="button"
										onClick={() => {
											onPick(template.id);
											onClose();
										}}
										className="group grid content-start gap-2 text-left outline-none"
									>
										<span className="border-border group-hover:border-primary/60 group-focus-visible:ring-ring/50 block overflow-hidden rounded-md border transition-colors group-focus-visible:ring-3">
											<Preview template={template} />
										</span>
										<span className="text-muted-foreground group-hover:text-foreground px-0.5 text-sm">{template.name}</span>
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
