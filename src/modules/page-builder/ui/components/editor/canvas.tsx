'use client';

import { useCallback, useState } from 'react';
import { CircleCheck, FilePenLine, House, Info, PanelsTopLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/libs/utils';
import type { TBlockData, TPageDocument } from '@/modules/page-builder/contracts';
import { PageRenderer, type TRendererEditor } from '@/modules/page-builder/ui/components/page-renderer';
import type { TDragSource } from '@/modules/page-builder/ui/document';
import { QuickSectionActions } from './quick-actions';

/** The width the page is laid out at. Desktop is at least this, and wider if there is room */
export const VIEWPORT_WIDTHS = { desktop: 1024, tablet: 768, mobile: 390 };
export type TViewport = keyof typeof VIEWPORT_WIDTHS;

const bar = (className: string) => <div className={cn('bg-muted rounded-sm', className)} />;

/** Grey stand-ins for the site's header and footer, so the page is seen in its place */
const HeaderPlaceholder = () => (
	<div className="flex h-16 items-center justify-between gap-6 border-b px-6">
		{bar('h-3 w-24')}
		<div className="flex items-center gap-3">
			{bar('h-2.5 w-12')}
			{bar('h-2.5 w-12')}
			{bar('h-2.5 w-12')}
		</div>
	</div>
);

const FooterPlaceholder = () => (
	<div className="flex items-center justify-between gap-4 border-t px-6 py-8">
		{bar('h-2.5 w-48 max-w-full')}
		<div className="flex gap-2">
			{bar('size-7 rounded-md')}
			{bar('size-7 rounded-md')}
			{bar('size-7 rounded-md')}
		</div>
	</div>
);

interface EditorCanvasProps {
	viewport: TViewport;
	document: TPageDocument;
	editor: TRendererEditor;
	data?: TBlockData;
	dragProps: React.HTMLAttributes<HTMLDivElement>;
	published: boolean;
	isHome: boolean;
	/** Whether the draft differs from what is saved or live */
	note: string | null;
	onClearSelection: () => void;
	onAdd: (source: TDragSource) => void;
	onTemplates: () => void;
}

/**
 * Lays the page out at the chosen width and shrinks it when the canvas is narrower, so a desktop
 * layout stays a desktop layout beside the sidebar and component panel.
 */
export function EditorCanvas({ viewport, document, editor, data, dragProps, published, isHome, note, onClearSelection, onAdd, onTemplates }: EditorCanvasProps) {
	const [available, setAvailable] = useState(0);
	const measure = useCallback((element: HTMLDivElement | null) => {
		if (!element) return;

		const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	const target = VIEWPORT_WIDTHS[viewport];
	const width = viewport === 'desktop' ? Math.max(target, available) : target;
	const zoom = available ? Math.min(1, available / width) : 1;

	return (
		<div
			aria-label="Canvas"
			className="bg-background min-h-0 flex-1 overflow-auto rounded-lg border [background-image:conic-gradient(var(--muted)_25%,transparent_0_50%,var(--muted)_0_75%,transparent_0)] [background-size:20px_20px]"
			onClick={onClearSelection}
			{...dragProps}
		>
			<div className="p-4 sm:p-6">
				<div ref={measure}>
					<div className="mx-auto mb-3 flex flex-wrap items-center gap-2" style={{ width: width * zoom }}>
						<p className="flex items-center gap-1.5 text-xs text-warning">
							<Info className="size-3.5 shrink-0" />
							The canvas is a simulation. Preview shows the real page.
						</p>
						<div className="ml-auto flex items-center gap-1.5">
							{note && <span className="text-muted-foreground text-xs">{note}</span>}
							<Badge variant={published ? 'secondary' : 'outline'} className="bg-background gap-1">
								{published ? <CircleCheck className="size-3" /> : <FilePenLine className="size-3" />}
								{published ? 'Published' : 'Draft'}
							</Badge>
							{isHome && (
								<Badge variant="outline" className="bg-background gap-1">
									<House className="size-3" />
									Home page
								</Badge>
							)}
						</div>
					</div>

					<div className="bg-background mx-auto shadow-xl ring-1 ring-black/5 dark:ring-white/10" style={{ width, zoom }}>
						<HeaderPlaceholder />
						<div className="flex min-h-[640px] flex-col">
							{document.sections.length === 0 ? (
								<div className="p-6">
									<div className="text-muted-foreground flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center">
										<div className="bg-muted flex size-10 items-center justify-center rounded-md">
											<PanelsTopLeft className="size-5" />
										</div>
										<div>
											<p className="text-foreground text-sm font-medium">Start with a section</p>
											<p className="mt-1 text-xs">Sections hold everything on the page.</p>
										</div>
										<QuickSectionActions onAdd={onAdd} onTemplates={onTemplates} />
									</div>
								</div>
							) : (
								<>
									<PageRenderer document={document} data={data} editor={editor} />
									<QuickSectionActions onAdd={onAdd} onTemplates={onTemplates} className="p-6" />
								</>
							)}
						</div>
						<FooterPlaceholder />
					</div>
				</div>
			</div>
		</div>
	);
}
