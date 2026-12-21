'use client';

import { LayoutPanelTop, LayoutTemplate, Plus, SeparatorHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/libs/utils';
import type { TDragSource } from '@/modules/page-builder/ui/document';
import { useCatalogSources } from '@/modules/page-builder/ui/hooks/use-page';
import { BLOCK_TOOLS } from './tools';

/** The buttons under the last section. They add at the end of the page */
export function QuickSectionActions({ onAdd, onTemplates, className }: { onAdd: (source: TDragSource) => void; onTemplates: () => void; className?: string }) {
	const { data: catalog } = useCatalogSources();

	return (
		// A click here is not a click on the empty canvas, which would clear the selection
		<div className={cn('flex items-center justify-center gap-2', className)} onClick={(event) => event.stopPropagation()}>
			<Button variant="outline" size="sm" onClick={() => onAdd({ columns: 1 })}>
				<Plus className="mr-1 size-4" />
				Add section
			</Button>
			<Button variant="outline" size="sm" onClick={onTemplates}>
				<LayoutPanelTop className="mr-1 size-4" />
				Templates
			</Button>
			<Button variant="outline" size="sm" className="size-8 p-0" onClick={() => onAdd({ block: 'separator' })} aria-label="Add separator" title="Add separator">
				<SeparatorHorizontal className="size-4" />
			</Button>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="outline" size="sm" className="size-8 p-0" aria-label="Add special section" title="Add special section">
						<LayoutTemplate className="size-4" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-52">
					<DropdownMenuLabel>Special sections</DropdownMenuLabel>
					{BLOCK_TOOLS.filter((tool) => tool.id !== 'separator' && (tool.id !== 'catalog' || catalog?.data?.length)).map((tool) => (
						<DropdownMenuItem key={tool.id} onSelect={() => onAdd(tool.source)}>
							<tool.icon />
							{tool.label}
						</DropdownMenuItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
