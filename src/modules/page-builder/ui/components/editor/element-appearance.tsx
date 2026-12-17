'use client';

import { ALIGNMENTS, DEVICES, ELEMENT_SPACES, ELEMENT_WIDTHS, TEXT_COLORS, TEXT_SIZES, type TElementSettings, type TElementType, type TPageElement } from '@/modules/page-builder/contracts';
import { COLORED_TYPES, SIZED_TYPES } from '@/modules/page-builder/ui/components/render/elements';
import { ChoiceField } from './choice-field';
import { SwitchField } from './fields';

const ALIGNMENT_LABELS: [string, string][] = ALIGNMENTS.map((value) => [value, value.charAt(0).toUpperCase() + value.slice(1)]);
const SPACE_LABELS: [string, string][] = ELEMENT_SPACES.map((value) => [value, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' }[value]]);
const WIDTH_LABELS: [string, string][] = ELEMENT_WIDTHS.map((value) => [value, { auto: 'Automatic', narrow: 'Narrow', full: 'Full width' }[value]]);
const SIZE_LABELS: [string, string][] = TEXT_SIZES.map((value) => [value, { sm: 'Small', base: 'Normal', lg: 'Large', xl: 'Very large' }[value]]);
const COLOR_LABELS: [string, string][] = TEXT_COLORS.map((value) => [value, { default: 'Normal', muted: 'Muted', primary: 'Primary', destructive: 'Alert' }[value]]);

const hasSize = (type: TElementType) => SIZED_TYPES.includes(type) || type === 'heading';

/** Whether an element has anything to style; images, forms and the like have not */
export const hasStyle = (type: TElementType) => hasSize(type) || COLORED_TYPES.includes(type);

type TProps = { element: TPageElement; onChange: (settings: TElementSettings) => void };

/** Look of the text. Pages saved before these settings existed keep their look: an unset value is the first choice */
export function ElementStyle({ element, onChange }: TProps) {
	const { settings, type } = element;
	const set = (changes: Partial<TElementSettings>) => onChange({ ...settings, ...changes });

	return (
		<div className="grid gap-4">
			{hasSize(type) && <ChoiceField label="Text size" value={settings.textSize ?? 'base'} options={SIZE_LABELS} onChange={(v) => set({ textSize: v as TElementSettings['textSize'] })} />}
			{COLORED_TYPES.includes(type) && <ChoiceField label="Color" value={settings.color ?? 'default'} options={COLOR_LABELS} onChange={(v) => set({ color: v as TElementSettings['color'] })} />}
		</div>
	);
}

/** Where the element sits: alignment, space, width and the devices it shows on */
export function ElementLayout({ element, onChange, hiddenByColumn = [] }: TProps & { hiddenByColumn?: readonly string[] }) {
	const { settings } = element;
	const set = (changes: Partial<TElementSettings>) => onChange({ ...settings, ...changes });
	const hidden = settings.hideOn ?? [];

	return (
		<div className="grid gap-4">
			<ChoiceField label="Alignment" value={settings.align} options={ALIGNMENT_LABELS} onChange={(v) => set({ align: v as TElementSettings['align'] })} />
			<ChoiceField label="Space above" value={settings.spaceBefore ?? 'none'} options={SPACE_LABELS} onChange={(v) => set({ spaceBefore: v as TElementSettings['spaceBefore'] })} />
			<ChoiceField label="Space below" value={settings.spaceAfter ?? 'none'} options={SPACE_LABELS} onChange={(v) => set({ spaceAfter: v as TElementSettings['spaceAfter'] })} />
			<ChoiceField label="Content width" value={settings.width ?? 'auto'} options={WIDTH_LABELS} onChange={(v) => set({ width: v as TElementSettings['width'] })} />
			<div className="grid gap-2">
				<p className="text-sm font-medium">Hide on</p>
				{hiddenByColumn.length > 0 && <p className="text-muted-foreground text-xs">Its column is already hidden on {hiddenByColumn.join(', ')}.</p>}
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
