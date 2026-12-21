'use client';

import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/libs/utils';
import type { TImageFocus } from '@/modules/page-builder/contracts';
import type { TPreviewOption } from './preview-field';

// Only the middle and the four edges exist, so the corners of the grid are left empty
const CELLS: (readonly [TImageFocus, string] | null)[] = [null, ['top', 'Top'], null, ['left', 'Left'], ['center', 'Center'], ['right', 'Right'], null, ['bottom', 'Bottom'], null];

/** Which part of a picture stays in view when it is cropped: a dot on a small frame, as in a photo editor */
export function FocusField({ label, value, onChange }: { label: string; value: TImageFocus; onChange: (value: TImageFocus) => void }) {
	const id = useId();

	return (
		<div className="grid gap-1.5">
			<Label id={id}>{label}</Label>
			<div role="radiogroup" aria-labelledby={id} className="bg-muted grid h-24 w-36 grid-cols-3 grid-rows-3 rounded-md border p-1">
				{CELLS.map((cell, index) =>
					cell ? (
						<button
							key={cell[0]}
							type="button"
							role="radio"
							aria-checked={value === cell[0]}
							aria-label={cell[1]}
							title={cell[1]}
							onClick={() => onChange(cell[0])}
							className="group flex items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<span className={cn('size-3 rounded-full border transition-colors', value === cell[0] ? 'border-primary bg-primary' : 'border-muted-foreground/60 group-hover:bg-muted-foreground/40')} />
						</button>
					) : (
						<span key={index} />
					),
				)}
			</div>
		</div>
	);
}

/** The shade over a picture, drawn from nothing to the darkest, and the white wash */
export const OVERLAY_TILES: TPreviewOption[] = [
	{ value: 'none', name: 'None', preview: 'bg-muted-foreground/15' },
	{ value: 'light', name: 'Light shade', preview: 'bg-foreground/30' },
	{ value: 'medium', name: 'Medium shade', preview: 'bg-foreground/55' },
	{ value: 'strong', name: 'Dark shade', preview: 'bg-foreground/80' },
	{ value: 'bright', name: 'White wash', preview: 'bg-background border border-border' },
];
