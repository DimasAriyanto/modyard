'use client';

import { DEVICES, GRID_GAPS, GRID_ROW_HEIGHTS, MAX_COLUMNS, SECTION_BACKGROUNDS, SECTION_BORDERS, SECTION_HEIGHTS, SECTION_PADDINGS, SECTION_WIDTHS, type TPageSection } from '@/modules/page-builder/contracts';
import { ANIMATION_TILES } from './animation-options';
import { PreviewField } from './preview-field';
import { Columns3, LayoutGrid } from 'lucide-react';
import { ChoiceField, type TChoice } from './choice-field';
import { FocusField, OVERLAY_TILES } from './focus-field';
import { CONTENT_POSITIONS, SECTION_POSITIONS } from './item-choices';
import { ImageField, SwitchField } from './fields';
import { Label } from '@/components/ui/label';
import { DIVIDERS } from '@/modules/page-builder/dividers';
import type { TEdge } from './shape-picker';

const label = <T extends string>(values: readonly T[], names: Record<T, string>): TChoice[] => values.map((value) => [value, names[value]]);

const BACKGROUNDS = label(SECTION_BACKGROUNDS, { none: 'None', muted: 'Muted', primary: 'Primary', dark: 'Dark' });
const BORDERS = label(SECTION_BORDERS, { none: 'None', thin: 'Thin', thick: 'Thick' });
const PADDINGS = label(SECTION_PADDINGS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });
const WIDTHS = label(SECTION_WIDTHS, { contained: 'Contained', narrow: 'Narrow', full: 'Full' });
const HEIGHTS = label(SECTION_HEIGHTS, { auto: 'Auto', md: 'Medium', lg: 'Large', screen: 'Screen' });
const LAYOUTS: TChoice[] = [['columns', 'Columns', Columns3], ['grid', 'Grid', LayoutGrid]];
const ROW_HEIGHTS = label(GRID_ROW_HEIGHTS, { sm: 'Small', md: 'Medium', lg: 'Large' });
const GAPS = label(GRID_GAPS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });

type TSettings = TPageSection['settings'];
type TProps = { section: TPageSection; onChange: (settings: TSettings) => void };

/** A row that shows the shape on an edge and opens the choice of shapes */
function ShapeRow({ label, shape, onOpen }: { label: string; shape: string | undefined; onOpen: () => void }) {
	return (
		<div className="grid gap-1.5">
			<Label>{label}</Label>
			<button type="button" aria-label={`${label}: ${shape ? DIVIDERS[shape as keyof typeof DIVIDERS].name : 'None'}`} onClick={onOpen} className="flex h-9 w-full items-center rounded-md border border-input bg-background px-3 text-left text-sm transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
				{shape ? DIVIDERS[shape as keyof typeof DIVIDERS].name : 'None'}
			</button>
		</div>
	);
}

/** The band's looks: background, picture, edges and entrance */
export function SectionStyle({ section, onChange, onShape }: TProps & { onShape: (edge: TEdge) => void }) {
	const settings = section.settings;
	const set = (changes: Partial<TSettings>) => onChange({ ...settings, ...changes });

	return (
		<div className="grid gap-4">
			<ChoiceField buttons label="Background" value={settings.background} options={BACKGROUNDS} onChange={(v) => set({ background: v as TSettings['background'] })} />
			<ImageField label="Background image" stock value={settings.image ?? ''} onChange={(image, credit) => set({ image: image || undefined, imageCredit: image ? credit : undefined })} />
			{settings.image && (
				<>
					<FocusField label="Part of the image to keep" value={settings.focus ?? 'center'} onChange={(focus) => set({ focus })} />
					<PreviewField label="Layer over the image" value={settings.overlay ?? 'none'} options={OVERLAY_TILES} onChange={(v) => set({ overlay: v as TSettings['overlay'] })} />
				</>
			)}
			<ChoiceField buttons label="Top border" value={settings.borderTop ?? 'none'} options={BORDERS} onChange={(v) => set({ borderTop: v as TSettings['borderTop'] })} />
			<ChoiceField buttons label="Bottom border" value={settings.borderBottom ?? 'none'} options={BORDERS} onChange={(v) => set({ borderBottom: v as TSettings['borderBottom'] })} />
			<ShapeRow label="Top shape" shape={settings.dividerTop?.shape} onOpen={() => onShape('top')} />
			<ShapeRow label="Bottom shape" shape={settings.dividerBottom?.shape} onOpen={() => onShape('bottom')} />
			<PreviewField label="Animation" value={settings.animation ?? 'none'} options={ANIMATION_TILES} onChange={(v) => set({ animation: v as TSettings['animation'] })} />
		</div>
	);
}

/** The band's size and place on the page, and the devices it shows on */
export function SectionLayout({ section, onChange }: TProps) {
	const settings = section.settings;
	const set = (changes: Partial<TSettings>) => onChange({ ...settings, ...changes });
	const hidden = settings.hideOn ?? [];
	const minHeight = settings.minHeight ?? 'auto';
	const layout = settings.layout ?? 'columns';
	// Going back to columns would break the limit of 6, so it waits until the extra ones are removed
	const tooMany = section.columns.length > MAX_COLUMNS;

	return (
		<div className="grid gap-4">
			<ChoiceField buttons label="Layout" value={layout} options={LAYOUTS} onChange={(v) => (v === 'columns' && tooMany ? undefined : set({ layout: v as TSettings['layout'] }))} />
			{layout === 'grid' && (
				<>
					<p className="text-muted-foreground text-xs">Columns take a height in rows, and fill the gaps in the row above.{tooMany ? ` Remove columns down to ${MAX_COLUMNS} to go back to Columns.` : ''}</p>
					<ChoiceField buttons label="Row height" value={settings.rowHeight ?? 'md'} options={ROW_HEIGHTS} onChange={(v) => set({ rowHeight: v as TSettings['rowHeight'] })} />
					<ChoiceField buttons label="Space between cells" value={settings.gap ?? 'md'} options={GAPS} onChange={(v) => set({ gap: v as TSettings['gap'] })} />
				</>
			)}
			<ChoiceField buttons label="Page width" value={settings.width} options={WIDTHS} onChange={(v) => set({ width: v as TSettings['width'] })} />
			<ChoiceField buttons label="Space above and below" value={settings.padding} options={PADDINGS} onChange={(v) => set({ padding: v as TSettings['padding'] })} />
			<ChoiceField buttons label="Minimum height" value={minHeight} options={HEIGHTS} onChange={(v) => set({ minHeight: v as TSettings['minHeight'] })} />
			{minHeight !== 'auto' && <ChoiceField buttons label="Content position" value={settings.align ?? 'top'} options={settings.layout === 'grid' ? CONTENT_POSITIONS : SECTION_POSITIONS} onChange={(v) => set({ align: v as TSettings['align'] })} />}
			<div className="grid gap-2">
				<p className="text-sm font-medium">Hide on</p>
				{DEVICES.map((device) => (
					<SwitchField
						key={device}
						label={device.charAt(0).toUpperCase() + device.slice(1)}
						checked={hidden.includes(device)}
						onChange={(on) => set({ hideOn: on ? [...hidden, device] : hidden.filter((other) => other !== device) })}
					/>
				))}
			</div>
		</div>
	);
}
