'use client';

import { COLUMN_BACKGROUNDS, COLUMN_BORDERS, COLUMN_HEIGHTS, COLUMN_PADDINGS, COLUMN_ROWS, COLUMN_SHADOWS, COLUMN_SPACINGS, DEVICES, IMAGE_FOCUS, IMAGE_OVERLAYS, type TColumnSettings, type TPageColumn } from '@/modules/page-builder/contracts';
import { AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, Columns3, Rows3 } from 'lucide-react';
import { ChoiceField, type TChoice } from './choice-field';
import { ITEM_CHOICES } from './item-choices';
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
const FOCUS = label(IMAGE_FOCUS, { center: 'Center', top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' });
const OVERLAYS = label(IMAGE_OVERLAYS, { none: 'None', light: 'Light', medium: 'Medium', strong: 'Strong', bright: 'Bright' });
const HEIGHTS = label(COLUMN_HEIGHTS, { auto: 'Auto', sm: 'Small', md: 'Medium', lg: 'Large' });
const ROWS: TChoice[] = COLUMN_ROWS.map((rows) => [String(rows), rows === 1 ? '1 row' : `${rows} rows`]);
const ALIGNS: TChoice[] = [['top', 'Top', AlignVerticalJustifyStart], ['center', 'Middle', AlignVerticalJustifyCenter], ['bottom', 'Bottom', AlignVerticalJustifyEnd]];
const FLOWS: TChoice[] = [['stack', 'One under the other', Rows3], ['row', 'Side by side', Columns3]];
const SPACINGS = label(COLUMN_SPACINGS, { sm: 'Small', md: 'Medium', lg: 'Large' });
const JUSTIFIES: TChoice[] = [['left', 'Left', AlignHorizontalJustifyStart], ['center', 'Center', AlignHorizontalJustifyCenter], ['right', 'Right', AlignHorizontalJustifyEnd]];
const WIDTHS: TChoice[] = Array.from({ length: 12 }, (_, i) => [String(i + 1), `${i + 1} of 12`]);

type TProps = { column: TPageColumn; onChange: (column: TPageColumn) => void };

/** The box around the column's content: what it looks like */
export function ColumnStyle({ column, onChange }: TProps) {
	const settings = column.settings ?? {};
	const set = (changes: Partial<TColumnSettings>) => onChange({ ...column, settings: { ...settings, ...changes } });

	return (
		<div className="grid gap-4">
			<ChoiceField label="Background" value={settings.background ?? 'none'} options={BACKGROUNDS} onChange={(v) => set({ background: v as TColumnSettings['background'] })} />
			<ImageField label="Background image" value={settings.image ?? ''} onChange={(image) => set({ image: image || undefined })} />
			{settings.image && (
				<>
					<ChoiceField label="Focus" value={settings.focus ?? 'center'} options={FOCUS} onChange={(v) => set({ focus: v as TColumnSettings['focus'] })} />
					<ChoiceField label="Overlay" value={settings.overlay ?? 'none'} options={OVERLAYS} onChange={(v) => set({ overlay: v as TColumnSettings['overlay'] })} />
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
export function ColumnLayout({ column, onChange, grid = false }: TProps & { grid?: boolean }) {
	const settings = column.settings ?? {};
	const set = (changes: Partial<TColumnSettings>) => onChange({ ...column, settings: { ...settings, ...changes } });
	const hidden = settings.hideOn ?? [];

	return (
		<div className="grid gap-6">
			<LayoutGroup title="Size">
			{DEVICES.map((device) => (
				<ChoiceField
					key={device}
					label={`Column width on ${device}`}
					value={String(column.width[device])}
					options={WIDTHS}
					onChange={(v) => onChange({ ...column, width: { ...column.width, [device]: Number(v) } })}
				/>
			))}
			{grid ? (
				<ChoiceField label="Height" value={String(settings.rows ?? 1)} options={ROWS} onChange={(v) => set({ rows: Number(v) })} />
			) : (
				<ChoiceField buttons label="Minimum height" value={settings.minHeight ?? 'auto'} options={HEIGHTS} onChange={(v) => set({ minHeight: v as TColumnSettings['minHeight'] })} />
			)}
			</LayoutGroup>
			<LayoutGroup title="Content">
			<ChoiceField buttons label="Content position" value={settings.align ?? 'top'} options={ALIGNS} onChange={(v) => set({ align: v as TColumnSettings['align'] })} />
			<ChoiceField buttons label="Elements" value={settings.flow ?? 'stack'} options={FLOWS} onChange={(v) => set({ flow: v as TColumnSettings['flow'] })} />
			{settings.flow === 'row' && (
				<>
					<ChoiceField buttons label="Space between" value={settings.spacing ?? 'md'} options={SPACINGS} onChange={(v) => set({ spacing: v as TColumnSettings['spacing'] })} />
					<ChoiceField buttons label="Items" value={settings.itemsAlign ?? 'center'} options={ITEM_CHOICES} onChange={(v) => set({ itemsAlign: v as TColumnSettings['itemsAlign'] })} />
					<ChoiceField buttons label="Row position" value={settings.justify ?? 'left'} options={JUSTIFIES} onChange={(v) => set({ justify: v as TColumnSettings['justify'] })} />
				</>
			)}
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
