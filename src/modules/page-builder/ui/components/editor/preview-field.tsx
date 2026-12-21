'use client';

import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/libs/utils';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** A choice drawn on its tile: with classes that give a shape, or with an icon */
export type TPreviewOption = { value: string; name: string; /** Classes that draw the shape on the tile */ preview?: string; icon?: LucideIcon };

function Tile({ option, selected, size }: { option: TPreviewOption; selected: boolean; size: 'sm' | 'lg' }) {
	const Icon = option.icon;

	return (
		<span className={cn('flex items-center justify-center', size === 'lg' ? 'size-9' : 'size-6')}>
			{Icon ? <Icon className={cn(size === 'lg' ? 'size-6' : 'size-4', selected ? 'text-primary' : 'text-muted-foreground')} /> : <span className={cn('bg-muted-foreground/40', size === 'lg' ? 'size-8' : 'size-5', selected && 'bg-primary', option.preview)} />}
		</span>
	);
}

/** For many choices that can be drawn: the chosen one on a button, and a grid of named tiles to pick from */
export function PreviewField({ label, value, options, onChange }: { label: string; value: string; options: TPreviewOption[]; onChange: (value: string) => void }) {
	const [open, setOpen] = useState(false);
	const current = options.find((option) => option.value === value) ?? options[0];

	return (
		<div className="grid gap-1.5">
			<Label>{label}</Label>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<button type="button" aria-label={`${label}: ${current.name}`} className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-background px-2 text-sm transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
						<Tile option={current} selected size="sm" />
						<span className="flex-1 truncate text-left">{current.name}</span>
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-72 p-2">
					<div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2">
						{options.map((option) => {
							const selected = option.value === value;

							return (
								<button
									key={option.value}
									type="button"
									role="radio"
									aria-checked={selected}
									onClick={() => {
										onChange(option.value);
										setOpen(false);
									}}
									className={cn('flex flex-col items-center gap-1 rounded-md border bg-background p-2 text-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none', selected ? 'border-primary ring-1 ring-primary' : 'border-border')}
								>
									<Tile option={option} selected={selected} size="lg" />
									<span className="w-full truncate text-center">{option.name}</span>
								</button>
							);
						})}
					</div>
				</PopoverContent>
			</Popover>
		</div>
	);
}
