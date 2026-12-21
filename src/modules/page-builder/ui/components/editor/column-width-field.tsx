'use client';

import { Label } from '@/components/ui/label';
import { cn } from '@/libs/utils';

/** The usual widths, named as people say them, out of the 12 parts a row is divided in */
const QUICK = [
	[12, 'Full'],
	[9, '3/4'],
	[8, '2/3'],
	[6, '1/2'],
	[4, '1/3'],
	[3, '1/4'],
] as const;

const PARTS = Array.from({ length: 12 }, (_, index) => index + 1);

/** A column's width: quick choices drawn as a bar of that share, and below them 12 parts for any other width */
export function ColumnWidthField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
	return (
		<div className="grid gap-1.5">
			<Label>{label}</Label>
			<div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5">
				{QUICK.map(([parts, name]) => (
					<button
						key={parts}
						type="button"
						role="radio"
						aria-checked={value === parts}
						aria-label={`${name} of the row`}
						onClick={() => onChange(parts)}
						className={cn('grid gap-1 rounded-md border bg-background p-1 text-center text-[11px] outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring', value === parts ? 'border-primary ring-1 ring-primary' : 'border-border')}
					>
						<span className="bg-muted flex h-4 overflow-hidden rounded-sm">
							<span className={cn('h-full', value === parts ? 'bg-primary' : 'bg-muted-foreground/40')} style={{ width: `${(parts / 12) * 100}%` }} />
						</span>
						{name}
					</button>
				))}
			</div>
			<div className="grid gap-1">
				<div role="radiogroup" aria-label={`${label}, out of 12 parts`} className="grid grid-cols-12 gap-0.5">
					{PARTS.map((part) => (
						<button
							key={part}
							type="button"
							role="radio"
							aria-checked={value === part}
							aria-label={`${part} of 12`}
							title={`${part} of 12`}
							onClick={() => onChange(part)}
							className={cn('h-3 rounded-[2px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring', part <= value ? 'bg-primary' : 'bg-muted hover:bg-muted-foreground/30')}
						/>
					))}
				</div>
				<p className="text-muted-foreground text-xs">{value} of 12 parts of the row</p>
			</div>
		</div>
	);
}
