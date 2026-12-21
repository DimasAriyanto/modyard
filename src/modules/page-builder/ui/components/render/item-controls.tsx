import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TItemOp } from '@/modules/page-builder/ui/document';

/** The controls for the items of the selected element on the editor canvas */
export type TItemControls = { count: number; onChange: (op: TItemOp) => void };

// A click here must not take the focus off the text being typed, or the text would be committed over the new list
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

/** A small button on the corner of an item that takes it out. Its parent must be `relative` */
export function RemoveItem({ controls, index }: { controls?: TItemControls; index: number }) {
	if (!controls || controls.count <= 1) return null;

	return (
		<Button
			type="button"
			variant="outline"
			size="icon-xs"
			aria-label="Remove this item"
			title="Remove this item"
			className="absolute -top-2 -right-2 z-10 bg-background text-foreground"
			onMouseDown={keepFocus}
			onClick={() => controls.onChange({ kind: 'remove', index })}
		>
			<X />
		</Button>
	);
}

/** Adds an empty item after the last one */
export function AddItem({ controls, label = 'Add item' }: { controls?: TItemControls; label?: string }) {
	if (!controls) return null;

	return (
		<div className="mt-2 flex justify-start">
			<Button type="button" variant="outline" size="xs" className="bg-background text-foreground" onMouseDown={keepFocus} onClick={() => controls.onChange({ kind: 'add', after: controls.count - 1 })}>
				<Plus />
				{label}
			</Button>
		</div>
	);
}
