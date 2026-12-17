'use client';

import { DEVICES, ELEMENT_SPACES, ELEMENT_WIDTHS, TEXT_COLORS, TEXT_SIZES, type TElementSettings, type TPageElement } from '@/modules/page-builder/contracts';
import { COLORED_TYPES, SIZED_TYPES } from '@/modules/page-builder/ui/components/render/elements';
import { ChoiceField } from './choice-field';
import { SwitchField } from './fields';

const SPACE_LABELS: [string, string][] = ELEMENT_SPACES.map((value) => [value, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' }[value]]);
const WIDTH_LABELS: [string, string][] = ELEMENT_WIDTHS.map((value) => [value, { auto: 'Automatic', narrow: 'Narrow', full: 'Full width' }[value]]);
const SIZE_LABELS: [string, string][] = TEXT_SIZES.map((value) => [value, { sm: 'Small', base: 'Normal', lg: 'Large', xl: 'Very large' }[value]]);
const COLOR_LABELS: [string, string][] = TEXT_COLORS.map((value) => [value, { default: 'Normal', muted: 'Muted', primary: 'Primary', destructive: 'Alert' }[value]]);

/** Settings every element shares. Pages saved before they existed keep their look: an unset value is the first choice */
export function ElementAppearance({ element, onChange }: { element: TPageElement; onChange: (settings: TElementSettings) => void }) {
	const { settings } = element;
	const set = (changes: Partial<TElementSettings>) => onChange({ ...settings, ...changes });
	const hidden = settings.hideOn ?? [];

	return (
		<div className="border-border grid gap-4 border-t pt-4">
			<p className="text-muted-foreground px-1 text-[11px] font-medium uppercase">Appearance</p>
			<ChoiceField label="Space above" value={settings.spaceBefore ?? 'none'} options={SPACE_LABELS} onChange={(v) => set({ spaceBefore: v as TElementSettings['spaceBefore'] })} />
			<ChoiceField label="Space below" value={settings.spaceAfter ?? 'none'} options={SPACE_LABELS} onChange={(v) => set({ spaceAfter: v as TElementSettings['spaceAfter'] })} />
			<ChoiceField label="Width" value={settings.width ?? 'auto'} options={WIDTH_LABELS} onChange={(v) => set({ width: v as TElementSettings['width'] })} />
			{(SIZED_TYPES.includes(element.type) || element.type === 'heading') && (
				<ChoiceField label="Text size" value={settings.textSize ?? 'base'} options={SIZE_LABELS} onChange={(v) => set({ textSize: v as TElementSettings['textSize'] })} />
			)}
			{COLORED_TYPES.includes(element.type) && <ChoiceField label="Color" value={settings.color ?? 'default'} options={COLOR_LABELS} onChange={(v) => set({ color: v as TElementSettings['color'] })} />}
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
