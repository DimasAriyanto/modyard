'use client';

import { DIVIDER_HEIGHTS, type TDivider, type TPageSection } from '@/modules/page-builder/contracts';
import { DIVIDERS, DIVIDER_DEPTH, DIVIDER_WIDTH, type TDividerShape } from '@/modules/page-builder/dividers';
import { ChoiceField } from './choice-field';
import { SwitchField } from './fields';
import { FullPagePicker, type TPickerOption } from './full-picker';

export type TEdge = 'top' | 'bottom';

const OPTIONS: TPickerOption[] = (Object.entries(DIVIDERS) as [TDividerShape, (typeof DIVIDERS)[TDividerShape]][]).map(([value, shape]) => ({
	value,
	name: shape.name,
	group: shape.category,
	tile: (
		<svg viewBox={`0 0 ${DIVIDER_WIDTH} ${DIVIDER_DEPTH}`} preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 bottom-0 h-3/4 w-full fill-primary">
			<path d={shape.path} />
		</svg>
	),
}));

const HEIGHTS: [string, string][] = [DIVIDER_HEIGHTS[0], DIVIDER_HEIGHTS[1], DIVIDER_HEIGHTS[2]].map((value) => [value, { sm: 'Small', md: 'Medium', lg: 'Large' }[value]]);

/** The edge of a section as a choice of shapes: picking changes the section, pointing at one shows it on the page without saving */
export function ShapePicker({
	section,
	edge,
	onChange,
	onPreview,
	onBack,
}: {
	section: TPageSection;
	edge: TEdge;
	onChange: (settings: TPageSection['settings']) => void;
	/** Settings to show on the page for now, or `null` to show the saved ones */
	onPreview: (settings: TPageSection['settings'] | null) => void;
	onBack: () => void;
}) {
	const key = edge === 'top' ? 'dividerTop' : 'dividerBottom';
	const divider = section.settings[key];
	const withDivider = (next: TDivider | undefined): TPageSection['settings'] => ({ ...section.settings, [key]: next });

	return (
		<FullPagePicker
			parent="Section"
			title={edge === 'top' ? 'Top shape' : 'Bottom shape'}
			noun="shape"
			options={OPTIONS}
			value={divider?.shape ?? ''}
			onPick={(shape) => {
				onPreview(null);
				onChange(withDivider({ ...divider, shape: shape as TDividerShape }));
			}}
			onClear={() => onChange(withDivider(undefined))}
			onPreview={(shape) => onPreview(shape ? withDivider({ ...divider, shape: shape as TDividerShape }) : null)}
			onBack={onBack}
		>
			{divider ? (
				<div className="grid gap-4">
					<ChoiceField buttons label="Height" value={divider.height ?? 'md'} options={HEIGHTS} onChange={(height) => onChange(withDivider({ ...divider, height: height as TDivider['height'] }))} />
					<SwitchField label="Mirror left to right" checked={!!divider.flip} onChange={(flip) => onChange(withDivider({ ...divider, flip: flip || undefined }))} />
				</div>
			) : (
				<p className="text-muted-foreground text-xs leading-relaxed">The shape is filled with the background of the section {edge === 'top' ? 'above' : 'below'}, so the two blend into each other.</p>
			)}
		</FullPagePicker>
	);
}
