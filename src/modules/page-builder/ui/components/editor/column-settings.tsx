'use client';

import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { COLUMN_BACKGROUNDS, COLUMN_BORDERS, COLUMN_HEIGHTS, COLUMN_PADDINGS, COLUMN_ROWS, COLUMN_SHADOWS, DEVICES, type TColumnSettings, type TPageColumn } from '@/modules/page-builder/contracts';
import { ChoiceField, type TChoice } from './choice-field';
import { ColumnWidthField } from './column-width-field';
import { FocusField, OVERLAY_TILES } from './focus-field';
import type { TViewport } from './canvas';
import { FlowFields } from './flow-fields';
import { CONTENT_POSITIONS } from './item-choices';
import { ImageField, SwitchField } from './fields';
import { ANIMATION_TILES } from './animation-options';
import { PreviewField, type TPreviewOption } from './preview-field';

const label = <T extends string>(values: readonly T[], names: Record<T, string>): TChoice[] => values.map((value) => [value, names[value]]);

const BACKGROUNDS = label(COLUMN_BACKGROUNDS, { none: 'None', muted: 'Muted', card: 'Card', primary: 'Primary', dark: 'Dark' });
const BORDERS = label(COLUMN_BORDERS, { none: 'None', thin: 'Thin', thick: 'Thick' });
// The tiles are small, so the corners are scaled down to read the same way as on the page
const RADII: TPreviewOption[] = [
	{ value: 'none', name: 'None', preview: 'rounded-none' },
	{ value: 'md', name: 'Medium', preview: 'rounded-sm' },
	{ value: 'lg', name: 'Large', preview: 'rounded-md' },
	{ value: 'xl', name: 'Extra large', preview: 'rounded-lg' },
	{ value: 'leaf-a', name: 'Leaf A', preview: 'rounded-sm rounded-tl-xl rounded-br-xl' },
	{ value: 'leaf-b', name: 'Leaf B', preview: 'rounded-sm rounded-tr-xl rounded-bl-xl' },
	{ value: 'arch', name: 'Arch', preview: 'rounded-sm rounded-t-full' },
	{ value: 'pill', name: 'Pill', preview: 'rounded-full' },
];
const SHADOWS = label(COLUMN_SHADOWS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });
const PADDINGS = label(COLUMN_PADDINGS, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' });
const HEIGHTS = label(COLUMN_HEIGHTS, { auto: 'Auto', sm: 'Small', md: 'Medium', lg: 'Large' });
const ROWS: TChoice[] = COLUMN_ROWS.map((rows) => [String(rows), String(rows)]);

type TProps = { column: TPageColumn; onChange: (column: TPageColumn) => void };

/** The box around the column's content: what it looks like */
export function ColumnStyle({ column, onChange }: TProps) {
	const settings = column.settings ?? {};
	const set = (changes: Partial<TColumnSettings>) => onChange({ ...column, settings: { ...settings, ...changes } });

	return (
		<div className="grid gap-4">
			<ChoiceField label="Background" value={settings.background ?? 'none'} options={BACKGROUNDS} onChange={(v) => set({ background: v as TColumnSettings['background'] })} />
			<ImageField label="Background image" stock value={settings.image ?? ''} onChange={(image, credit) => set({ image: image || undefined, imageCredit: image ? credit : undefined })} />
			{settings.image && (
				<>
					<FocusField label="Part of the image to keep" value={settings.focus ?? 'center'} onChange={(focus) => set({ focus })} />
					<PreviewField label="Layer over the image" value={settings.overlay ?? 'none'} options={OVERLAY_TILES} onChange={(v) => set({ overlay: v as TColumnSettings['overlay'] })} />
				</>
			)}
			<ChoiceField buttons label="Border" value={settings.border ?? 'none'} options={BORDERS} onChange={(v) => set({ border: v as TColumnSettings['border'] })} />
			<PreviewField label="Corners" value={settings.radius ?? 'none'} options={RADII} onChange={(v) => set({ radius: v as TColumnSettings['radius'] })} />
			<ChoiceField buttons label="Shadow" value={settings.shadow ?? 'none'} options={SHADOWS} onChange={(v) => set({ shadow: v as TColumnSettings['shadow'] })} />
			<ChoiceField buttons label="Space inside" value={settings.padding ?? 'none'} options={PADDINGS} onChange={(v) => set({ padding: v as TColumnSettings['padding'] })} />
			<PreviewField label="Animation" value={settings.animation ?? 'none'} options={ANIMATION_TILES} onChange={(v) => set({ animation: v as TColumnSettings['animation'] })} />
		</div>
	);
}

function LayoutGroup({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="grid gap-4">
			<p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
			{children}
		</div>
	);
}

/** Where the column sits in the row, and the devices it shows on */
/** In a Grid section the column's height is counted in rows, so its own minimum height is left out */
export function ColumnLayout({ column, onChange, grid = false, device = 'desktop' }: TProps & { grid?: boolean; device?: TViewport }) {
	const settings = column.settings ?? {};
	const set = (changes: Partial<TColumnSettings>) => onChange({ ...column, settings: { ...settings, ...changes } });
	const hidden = settings.hideOn ?? [];
	const setWidth = (screen: TViewport, parts: number) => onChange({ ...column, width: { ...column.width, [screen]: parts } });

	return (
		<div className="grid gap-6">
			<LayoutGroup title="Size">
			<ColumnWidthField label={device === 'desktop' ? 'Column width' : `Column width on ${device}`} value={column.width[device]} onChange={(parts) => setWidth(device, parts)} />
			<Collapsible className="grid gap-3">
				<CollapsibleTrigger className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs [&[data-state=open]>svg]:rotate-180">
					Width on the other screens
					<ChevronDown className="size-3.5 transition-transform" />
				</CollapsibleTrigger>
				<CollapsibleContent className="grid gap-4">
					{DEVICES.filter((other) => other !== device).map((other) => (
						<ColumnWidthField key={other} label={`Column width on ${other}`} value={column.width[other]} onChange={(parts) => setWidth(other, parts)} />
					))}
				</CollapsibleContent>
			</Collapsible>
			{grid ? (
				<ChoiceField buttons label="Height in rows" value={String(settings.rows ?? 1)} options={ROWS} onChange={(v) => set({ rows: Number(v) })} />
			) : (
				<ChoiceField buttons label="Minimum height" value={settings.minHeight ?? 'auto'} options={HEIGHTS} onChange={(v) => set({ minHeight: v as TColumnSettings['minHeight'] })} />
			)}
			</LayoutGroup>
			<LayoutGroup title="Content">
			<ChoiceField buttons label="Content position" value={settings.align ?? 'top'} options={CONTENT_POSITIONS} onChange={(v) => set({ align: v as TColumnSettings['align'] })} />
			<FlowFields source={settings} device={device} onChange={(next) => onChange({ ...column, settings: next })} />
			</LayoutGroup>
			<LayoutGroup title="Visibility">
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
			</LayoutGroup>
		</div>
	);
}
