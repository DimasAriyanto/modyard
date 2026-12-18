'use client';

import { useDeferredValue, useState } from 'react';
import { Search } from 'lucide-react';
import { Icon, type IconName } from '@/components/icon';
import { ICON_NAMES } from '@/components/icon-names';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/libs/utils';

/** The first icons shown, and the most shown for a search, so the grid stays light */
const SHOWN = 150;

type TProps = { open: boolean; value: string; onPick: (name: string) => void; onClose: () => void };

/** A grid of icons to choose from, with a search. Picking one closes it */
export function IconDialog({ open, value, onPick, onClose }: TProps) {
	const [query, setQuery] = useState('');
	const search = useDeferredValue(query.trim().toLowerCase());
	const found = search ? ICON_NAMES.filter((name) => name.toLowerCase().includes(search)) : ICON_NAMES;
	const shown = found.slice(0, SHOWN);

	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			{/* The box itself does not scroll (it would, by default, and scroll away the search); only the grid does */}
			<DialogContent className="overflow-hidden sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Choose an icon</DialogTitle>
					<DialogDescription>Search by name, such as “heart”, “truck” or “phone”.</DialogDescription>
				</DialogHeader>
				<div className="relative">
					<Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
					<Input autoFocus placeholder="Search icons" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
				</div>
				<div className="-mx-1 h-[55vh] overflow-y-auto px-1">
					{shown.length === 0 ? (
						<p className="text-muted-foreground py-8 text-center text-sm">No icon matches “{query}”.</p>
					) : (
						<div role="listbox" aria-label="Icons" className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1">
							{shown.map((name) => (
								<button
									key={name}
									type="button"
									role="option"
									aria-selected={name === value}
									title={name}
									onClick={() => {
										onPick(name);
										onClose();
									}}
									className={cn('hover:bg-accent flex aspect-square items-center justify-center rounded-md', name === value && 'bg-primary text-primary-foreground hover:bg-primary')}
								>
									<Icon name={name as IconName} className="size-5" />
									<span className="sr-only">{name}</span>
								</button>
							))}
						</div>
					)}
					{found.length > shown.length && <p className="text-muted-foreground pt-3 text-center text-xs">{found.length - shown.length} more. Type a name to narrow the list.</p>}
				</div>
			</DialogContent>
		</Dialog>
	);
}
