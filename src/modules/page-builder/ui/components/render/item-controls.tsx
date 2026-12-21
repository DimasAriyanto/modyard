import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TItemOp } from '@/modules/page-builder/ui/document';

/** The controls for the items of the selected element on the editor canvas */
export type TItemControls = {
	count: number;
	/** `focus` asks the canvas to move the cursor to the item that is left to type in: the new one, or the one before a removed item */
	onChange: (op: TItemOp, focus?: boolean) => void;
	/** The item that should receive the cursor. `seq` changes with every request, so asking for the same place twice works */
	focus?: { index: number; seq: number };
};

// A click here must not take the focus off the text being typed, or the text would be committed over the new list
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

/** What an item's own text needs to be typed in as a list: the cursor lands here when asked for, Enter adds an item after it and Backspace in an empty one takes it out */
export function listKeys(controls: TItemControls | undefined, index: number) {
	if (!controls) return {};

	return {
		autoFocus: controls.focus?.index === index ? controls.focus.seq : undefined,
		onEnter: () => controls.onChange({ kind: 'add', after: index }, true),
		onBackspaceEmpty: controls.count > 1 ? () => controls.onChange({ kind: 'remove', index }, true) : undefined,
	};
}

/** Only the cursor, for items whose Enter and Backspace keep their usual meaning */
export const focusOf = (controls: TItemControls | undefined, index: number) => ({ autoFocus: controls?.focus?.index === index ? controls.focus.seq : undefined });

/** Two small buttons on the corner of an item: one adds an item after it, one takes it out. Its parent must be `relative` */
export function ItemTools({ controls, index }: { controls?: TItemControls; index: number }) {
	if (!controls) return null;

	return (
		<div className="absolute -top-2 -right-2 z-10 flex gap-1">
			<Button type="button" variant="outline" size="icon-xs" aria-label="Add an item after this one" title="Add an item after this one" className="bg-background text-foreground" onMouseDown={keepFocus} onClick={() => controls.onChange({ kind: 'add', after: index }, true)}>
				<Plus />
			</Button>
			{controls.count > 1 && (
				<Button type="button" variant="outline" size="icon-xs" aria-label="Remove this item" title="Remove this item" className="bg-background text-foreground" onMouseDown={keepFocus} onClick={() => controls.onChange({ kind: 'remove', index })}>
					<X />
				</Button>
			)}
		</div>
	);
}

/** Adds an empty item after the last one */
export function AddItem({ controls, label = 'Add item' }: { controls?: TItemControls; label?: string }) {
	if (!controls) return null;

	return (
		<div className="mt-2 flex justify-start">
			<Button type="button" variant="outline" size="xs" className="bg-background text-foreground" onMouseDown={keepFocus} onClick={() => controls.onChange({ kind: 'add', after: controls.count - 1 }, true)}>
				<Plus />
				{label}
			</Button>
		</div>
	);
}
