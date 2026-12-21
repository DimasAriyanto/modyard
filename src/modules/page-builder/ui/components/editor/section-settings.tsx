'use client';

import { DEVICES, GRID_GAPS, GRID_ROW_HEIGHTS, IMAGE_FOCUS, MAX_COLUMNS, SECTION_BACKGROUNDS, SECTION_BORDERS, SECTION_HEIGHTS, SECTION_OVERLAYS, SECTION_PADDINGS, SECTION_WIDTHS, type TPageSection } from '@/modules/page-builder/contracts';
import { ANIMATION_TILES } from './animation-options';
import { PreviewField } from './preview-field';
import { Columns3, LayoutGrid } from 'lucide-react';
import { ChoiceField, type TChoice } from './choice-field';
import { CONTENT_POSITIONS } from './item-choices';
import { ImageField, SwitchField } from './fields';

const label = <T extends string>(values: readonly T[], names: Record<T, string>): TChoice[] => values.map((value) => [value, names[value]]);

const BACKGROUNDS = label(SECTION_BACKGROUNDS, { none: 'None', muted: 'Muted', primary: 'Primary', dark: 'Dark' });
const OVERLAYS = label(SECTION_OVERLAYS, { none: 'None', light: 'Light', medium: 'Medium', strong: 'Strong', bright: 'Bright' });
const FOCUS = label(IMAGE_FOCUS, { center: 'Center', top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' });
const BORDERS = label(SECTION_BORDERS, { none: 'None', thin: 'Thin', thick: 'Thick' });
const PADDINGS = label(SECTION_PADDINGS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });
const WIDTHS = label(SECTION_WIDTHS, { contained: 'Contained', full: 'Full' });
const HEIGHTS = label(SECTION_HEIGHTS, { auto: 'Auto', md: 'Medium', lg: 'Large', screen: 'Screen' });
const LAYOUTS: TChoice[] = [['columns', 'Columns', Columns3], ['grid', 'Grid', LayoutGrid]];
const ROW_HEIGHTS = label(GRID_ROW_HEIGHTS, { sm: 'Small', md: 'Medium', lg: 'Large' });
const GAPS = label(GRID_GAPS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });

type TSettings = TPageSection['settings'];
type TProps = { section: TPageSection; onChange: (settings: TSettings) => void };

/** The band's looks: background, picture, edges and entrance */
export function SectionStyle({ section, onChange }: TProps) {
	const settings = section.settings;
	const set = (changes: Partial<TSettings>) => onChange({ ...settings, ...changes });

	return (
		<div className="grid gap-4">
			<ChoiceField buttons label="Background" value={settings.background} options={BACKGROUNDS} onChange={(v) => set({ background: v as TSettings['background'] })} />
			<ImageField label="Background image" value={settings.image ?? ''} onChange={(image) => set({ image: image || undefined })} />
			{settings.image && (
				<>
					<ChoiceField label="Focus" value={settings.focus ?? 'center'} options={FOCUS} onChange={(v) => set({ focus: v as TSettings['focus'] })} />
					<ChoiceField label="Overlay" value={settings.overlay ?? 'none'} options={OVERLAYS} onChange={(v) => set({ overlay: v as TSettings['overlay'] })} />
				</>
			)}
			<ChoiceField buttons label="Top border" value={settings.borderTop ?? 'none'} options={BORDERS} onChange={(v) => set({ borderTop: v as TSettings['borderTop'] })} />
			<ChoiceField buttons label="Bottom border" value={settings.borderBottom ?? 'none'} options={BORDERS} onChange={(v) => set({ borderBottom: v as TSettings['borderBottom'] })} />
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
			{minHeight !== 'auto' && <ChoiceField buttons label="Content position" value={settings.align ?? 'top'} options={CONTENT_POSITIONS} onChange={(v) => set({ align: v as TSettings['align'] })} />}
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
