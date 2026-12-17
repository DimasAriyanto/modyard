'use client';

import { cn } from '@/libs/utils';
import { Label } from '@/components/ui/label';

export type TShapeOption = { value: string; name: string; /** Classes that draw the shape on the small tile */ preview: string };

/** A row of small tiles, each drawn in the shape it stands for; the chosen one is outlined */
export function ShapeField({ label, value, options, onChange }: { label: string; value: string; options: TShapeOption[]; onChange: (value: string) => void }) {
	return (
		<div className="grid gap-1.5">
			<Label>{label}</Label>
			<div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
				{options.map((option) => {
					const selected = option.value === value;

					return (
						<button
							key={option.value}
							type="button"
							role="radio"
							aria-checked={selected}
							aria-label={option.name}
							title={option.name}
							onClick={() => onChange(option.value)}
							className={cn('flex aspect-square items-center justify-center rounded-md border bg-background transition-colors hover:bg-accent', selected ? 'border-primary ring-1 ring-primary' : 'border-border')}
						>
							<span className={cn('size-6 bg-muted-foreground/40', selected && 'bg-primary', option.preview)} />
						</button>
					);
				})}
			</div>
		</div>
	);
}
