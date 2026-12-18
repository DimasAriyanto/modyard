'use client';

import { useDeferredValue, useState } from 'react';
import { Search } from 'lucide-react';
import { EMOJI_GROUPS, findEmojis, type TEmoji } from '@/components/emoji-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type TProps = { open: boolean; onPick: (emoji: string) => void; onClose: () => void };

/** A grid of emojis to choose from, with a search. Picking one closes it */
export function EmojiDialog({ open, onPick, onClose }: TProps) {
	const [query, setQuery] = useState('');
	const search = useDeferredValue(query.trim());
	const found = search ? findEmojis(search) : null;

	const grid = (items: TEmoji[]) => (
		<div role="listbox" aria-label="Emojis" className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
			{items.map(({ char, words }) => (
				<button
					key={char}
					type="button"
					role="option"
					aria-selected={false}
					title={words.split(' ')[0]}
					onClick={() => {
						onPick(char);
						onClose();
					}}
					className="hover:bg-accent flex aspect-square items-center justify-center rounded-md text-2xl"
				>
					{char}
				</button>
			))}
		</div>
	);

	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			{/* Only the grid scrolls, so the search stays in view */}
			<DialogContent className="overflow-hidden sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Choose an emoji</DialogTitle>
					<DialogDescription>Search by name, such as “heart”, “cheese” or “party”.</DialogDescription>
				</DialogHeader>
				<div className="relative">
					<Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
					<Input autoFocus placeholder="Search emojis" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
				</div>
				<div className="-mx-1 h-[50vh] overflow-y-auto px-1">
					{found ? (
						found.length ? grid(found) : <p className="text-muted-foreground py-8 text-center text-sm">No emoji matches “{search}”.</p>
					) : (
						EMOJI_GROUPS.map((group) => (
							<section key={group.name} className="pb-3">
								<h3 className="text-muted-foreground pb-1 text-xs font-medium">{group.name}</h3>
								{grid(group.items)}
							</section>
						))
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
