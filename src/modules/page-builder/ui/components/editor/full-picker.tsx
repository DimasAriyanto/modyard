'use client';

import { useState, type ReactNode } from 'react';
import { ChevronLeft, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/libs/utils';

/** A choice in the picker: its value, its name, the group it belongs to and what its tile shows */
export type TPickerOption = { value: string; name: string; group: string; tile: ReactNode };

/** A checkerboard, so a shape with see-through parts can be told from the page behind it */
export const CHECKERBOARD = '[background-image:conic-gradient(var(--muted)_25%,transparent_0_50%,var(--muted)_0_75%,transparent_0)] [background-size:12px_12px]';

// A list this long gets a search box
const SEARCH_FROM = 8;

interface FullPickerProps {
	/** Where the person came from, and what is being chosen: "‹ Section / Shape" */
	parent: string;
	title: string;
	/** What one choice is called, in the singular: "shape" */
	noun: string;
	options: TPickerOption[];
	/** The chosen value, or '' for none */
	value: string;
	onPick: (value: string) => void;
	/** Takes the choice away. Left out when a value is always needed */
	onClear?: () => void;
	/** The tile that is pointed at, or `null` when the pointer leaves: for a live look at it on the page before choosing */
	onPreview?: (value: string | null) => void;
	onBack: () => void;
	/** More settings for the chosen value, shown under the value */
	children?: ReactNode;
}

/**
 * A whole panel for choosing from many things that can be drawn. A row with the chosen one and a button to take it away,
 * a search box and tabs for the groups when there are many, and a grid of named tiles by group. Pointing at a tile
 * previews it on the page; going back leaves the page as it was.
 */
export function FullPagePicker({ parent, title, noun, options, value, onPick, onClear, onPreview, onBack, children }: FullPickerProps) {
	const [query, setQuery] = useState('');
	const [group, setGroup] = useState('all');
	const groups = [...new Set(options.map((option) => option.group))];
	const needle = query.trim().toLowerCase();
	const shown = options.filter((option) => (group === 'all' || option.group === group) && (!needle || option.name.toLowerCase().includes(needle)));
	const current = options.find((option) => option.value === value);
	const back = () => {
		onPreview?.(null);
		onBack();
	};

	return (
		<div className="grid gap-4">
			<button type="button" onClick={back} className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs outline-none focus-visible:underline">
				<ChevronLeft className="size-4" />
				{parent} / {title}
			</button>

			<div className="flex items-center gap-2 rounded-md border bg-background p-1.5 pl-3 text-sm">
				<span className="min-w-0 flex-1 truncate">{current?.name ?? 'None'}</span>
				{onClear && current && (
					<Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove the ${noun}`} onClick={onClear}>
						<X />
					</Button>
				)}
			</div>

			{children}

			{options.length > SEARCH_FROM && (
				<div className="relative">
					<Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
					<Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${noun}s`} aria-label={`Search ${noun}s`} className="pl-8" />
				</div>
			)}
			{groups.length > 1 && (
				<Tabs value={group} onValueChange={setGroup}>
					<TabsList className="flex h-auto w-full flex-wrap">
						<TabsTrigger value="all" className="text-xs">
							All
						</TabsTrigger>
						{groups.map((name) => (
							<TabsTrigger key={name} value={name} className="text-xs">
								{name}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
			)}

			{shown.length === 0 ? (
				<p className="text-muted-foreground py-6 text-center text-sm">Nothing matches “{query}”.</p>
			) : (
				<div className="grid gap-4" onMouseLeave={() => onPreview?.(null)}>
					{groups
						.filter((name) => shown.some((option) => option.group === name))
						.map((name) => (
							<div key={name} className="grid gap-2">
								{groups.length > 1 && <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">{name}</p>}
								<div role="radiogroup" aria-label={name} className="grid grid-cols-2 gap-2">
									{shown
										.filter((option) => option.group === name)
										.map((option) => {
											const selected = option.value === value;

											return (
												<button
													key={option.value}
													type="button"
													role="radio"
													aria-checked={selected}
													onClick={() => onPick(option.value)}
													onMouseEnter={() => onPreview?.(option.value)}
													onFocus={() => onPreview?.(option.value)}
													onBlur={() => onPreview?.(null)}
													className={cn('grid gap-1.5 rounded-md border bg-background p-1.5 text-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none', selected ? 'border-primary ring-1 ring-primary' : 'border-border')}
												>
													<span className={cn('relative block h-14 overflow-hidden rounded-sm', CHECKERBOARD)}>{option.tile}</span>
													<span className="truncate text-center">{option.name}</span>
												</button>
											);
										})}
								</div>
							</div>
						))}
				</div>
			)}
		</div>
	);
}
