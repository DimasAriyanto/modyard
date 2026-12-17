'use client';

import { ANIMATIONS, DEVICES, GRID_GAPS, GRID_ROW_HEIGHTS, IMAGE_FOCUS, MAX_COLUMNS, SECTION_ALIGNS, SECTION_BACKGROUNDS, SECTION_BORDERS, SECTION_HEIGHTS, SECTION_LAYOUTS, SECTION_OVERLAYS, SECTION_PADDINGS, SECTION_WIDTHS, type TPageSection } from '@/modules/page-builder/contracts';
import { ChoiceField } from './choice-field';
import { ImageField, SwitchField } from './fields';

const label = <T extends string>(values: readonly T[], names: Record<T, string>): [string, string][] => values.map((value) => [value, names[value]]);

const BACKGROUNDS = label(SECTION_BACKGROUNDS, { none: 'None', muted: 'Muted', primary: 'Primary', dark: 'Dark' });
const OVERLAYS = label(SECTION_OVERLAYS, { none: 'None', light: 'Light', medium: 'Medium', strong: 'Strong', bright: 'Bright' });
const FOCUS = label(IMAGE_FOCUS, { center: 'Center', top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' });
const BORDERS = label(SECTION_BORDERS, { none: 'None', thin: 'Thin', thick: 'Thick' });
const PADDINGS = label(SECTION_PADDINGS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });
const WIDTHS = label(SECTION_WIDTHS, { contained: 'Contained', full: 'Full' });
const HEIGHTS = label(SECTION_HEIGHTS, { auto: 'Fit content', md: 'Medium', lg: 'Large', screen: 'Full screen' });
const LAYOUTS = label(SECTION_LAYOUTS, { columns: 'Columns', grid: 'Grid' });
const ROW_HEIGHTS = label(GRID_ROW_HEIGHTS, { sm: 'Small', md: 'Medium', lg: 'Large' });
const GAPS = label(GRID_GAPS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });
const ALIGNS = label(SECTION_ALIGNS, { top: 'Top', center: 'Middle', bottom: 'Bottom' });
const ANIMATION_LABELS = label(ANIMATIONS, { none: 'None', fade: 'Fade in', up: 'Rise up', left: 'Slide from left', right: 'Slide from right', zoom: 'Zoom in' });

type TSettings = TPageSection['settings'];
type TProps = { section: TPageSection; onChange: (settings: TSettings) => void };

/** The band's looks: background, picture, edges and entrance */
export function SectionStyle({ section, onChange }: TProps) {
	const settings = section.settings;
	const set = (changes: Partial<TSettings>) => onChange({ ...settings, ...changes });

	return (
		<div className="grid gap-4">
			<ChoiceField label="Background" value={settings.background} options={BACKGROUNDS} onChange={(v) => set({ background: v as TSettings['background'] })} />
			<ImageField label="Background image" value={settings.image ?? ''} onChange={(image) => set({ image: image || undefined })} />
			{settings.image && (
				<>
					<ChoiceField label="Focus" value={settings.focus ?? 'center'} options={FOCUS} onChange={(v) => set({ focus: v as TSettings['focus'] })} />
					<ChoiceField label="Overlay" value={settings.overlay ?? 'none'} options={OVERLAYS} onChange={(v) => set({ overlay: v as TSettings['overlay'] })} />
				</>
			)}
			<ChoiceField label="Top border" value={settings.borderTop ?? 'none'} options={BORDERS} onChange={(v) => set({ borderTop: v as TSettings['borderTop'] })} />
			<ChoiceField label="Bottom border" value={settings.borderBottom ?? 'none'} options={BORDERS} onChange={(v) => set({ borderBottom: v as TSettings['borderBottom'] })} />
			<ChoiceField label="Animation" value={settings.animation ?? 'none'} options={ANIMATION_LABELS} onChange={(v) => set({ animation: v as TSettings['animation'] })} />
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
			<ChoiceField label="Layout" value={layout} options={LAYOUTS} onChange={(v) => (v === 'columns' && tooMany ? undefined : set({ layout: v as TSettings['layout'] }))} />
			{layout === 'grid' && (
				<>
					<p className="text-muted-foreground text-xs">Columns take a height in rows, and fill the gaps in the row above.{tooMany ? ` Remove columns down to ${MAX_COLUMNS} to go back to Columns.` : ''}</p>
					<ChoiceField label="Row height" value={settings.rowHeight ?? 'md'} options={ROW_HEIGHTS} onChange={(v) => set({ rowHeight: v as TSettings['rowHeight'] })} />
					<ChoiceField label="Space between cells" value={settings.gap ?? 'md'} options={GAPS} onChange={(v) => set({ gap: v as TSettings['gap'] })} />
				</>
			)}
			<ChoiceField label="Page width" value={settings.width} options={WIDTHS} onChange={(v) => set({ width: v as TSettings['width'] })} />
			<ChoiceField label="Space above and below" value={settings.padding} options={PADDINGS} onChange={(v) => set({ padding: v as TSettings['padding'] })} />
			<ChoiceField label="Minimum height" value={minHeight} options={HEIGHTS} onChange={(v) => set({ minHeight: v as TSettings['minHeight'] })} />
			{minHeight !== 'auto' && <ChoiceField label="Content position" value={settings.align ?? 'top'} options={ALIGNS} onChange={(v) => set({ align: v as TSettings['align'] })} />}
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
