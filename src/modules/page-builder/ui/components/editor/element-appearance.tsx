'use client';

import { DEVICES, ELEMENT_SPACES, ELEMENT_WIDTHS, ICON_FILLS, ICON_SHAPES, ICON_SIZES, IMAGE_SHAPES, TEXT_COLORS, TEXT_SIZES, type TElementSettings, type TElementType, type TPageElement } from '@/modules/page-builder/contracts';
import { IMAGE_SHAPE_FORMS } from '@/modules/page-builder/elements/look';
import { COLORED_TYPES, isFit, SIZED_TYPES } from '@/modules/page-builder/ui/components/render/elements';
import { ChoiceField, type TChoice } from './choice-field';
import { ROW_POSITIONS, TEXT_ALIGNMENTS } from './item-choices';
import { SwitchField } from './fields';
import { PreviewField, type TPreviewOption } from './preview-field';

const SPACE_LABELS: TChoice[] = ELEMENT_SPACES.map((value) => [value, { none: 'None', sm: 'Small', md: 'Medium', lg: 'Large' }[value]]);
const WIDTH_LABELS: TChoice[] = ELEMENT_WIDTHS.map((value) => [value, { auto: 'Auto', fit: 'Fit', narrow: 'Narrow', full: 'Full' }[value]]);
const SIZE_LABELS: TChoice[] = TEXT_SIZES.map((value) => [value, { sm: 'Small', base: 'Normal', lg: 'Large', xl: 'Huge' }[value]]);
const COLOR_LABELS: TChoice[] = TEXT_COLORS.map((value) => [value, { default: 'Normal', muted: 'Muted', primary: 'Primary', destructive: 'Alert' }[value]]);

const ICON_SIZE_LABELS: TChoice[] = ICON_SIZES.map((value) => [value, { sm: 'Small', md: 'Medium', lg: 'Large', xl: 'Huge' }[value]]);
const ICON_SHAPE_LABELS: TChoice[] = ICON_SHAPES.map((value) => [value, { none: 'None', circle: 'Circle', rounded: 'Rounded' }[value]]);
const ICON_FILL_LABELS: TChoice[] = ICON_FILLS.map((value) => [value, { soft: 'Soft', solid: 'Solid', outline: 'Outline' }[value]]);

const SHAPE_NAMES: Record<(typeof IMAGE_SHAPES)[number], string> = {
	rounded: 'Rounded',
	square: 'Square',
	'leaf-left': 'Leaf left',
	'leaf-right': 'Leaf right',
	arch: 'Arch',
	pill: 'Pill',
	circle: 'Circle',
	hexagon: 'Hexagon',
	diamond: 'Diamond',
	triangle: 'Triangle',
	pentagon: 'Pentagon',
	star: 'Star',
};
// The tiles draw the same outline as the page; an arch and a pill take their own proportions
const SHAPE_TILES: TPreviewOption[] = IMAGE_SHAPES.map((shape) => ({
	value: shape,
	name: SHAPE_NAMES[shape],
	preview: shape === 'arch' ? `h-7 w-5 ${IMAGE_SHAPE_FORMS.arch}` : shape === 'pill' ? `h-4 w-7 ${IMAGE_SHAPE_FORMS.pill}` : IMAGE_SHAPE_FORMS[shape],
}));

const hasSize = (type: TElementType) => SIZED_TYPES.includes(type) || type === 'heading';

/** Whether an element has anything to style; forms and the like have not */
export const hasStyle = (type: TElementType) => hasSize(type) || COLORED_TYPES.includes(type) || type === 'image';

type TProps = { element: TPageElement; onChange: (settings: TElementSettings) => void };
type TStyleProps = { element: TPageElement; onChange: (element: TPageElement) => void };

/** Look of the text. Pages saved before these settings existed keep their look: an unset value is the first choice */
export function ElementStyle({ element, onChange }: TStyleProps) {
	const { settings, type } = element;
	const set = (changes: Partial<TElementSettings>) => onChange({ ...element, settings: { ...settings, ...changes } });

	return (
		<div className="grid gap-4">
			{hasSize(type) && <ChoiceField buttons label="Text size" value={settings.textSize ?? 'base'} options={SIZE_LABELS} onChange={(v) => set({ textSize: v as TElementSettings['textSize'] })} />}
			{element.type === 'image' && <PreviewField label="Shape" value={element.content.shape ?? 'rounded'} options={SHAPE_TILES} onChange={(shape) => onChange({ ...element, content: { ...element.content, shape: shape as (typeof IMAGE_SHAPES)[number] } })} />}
			{element.type === 'image' && <SwitchField label="Fill the column" checked={!!element.content.fill} onChange={(fill) => onChange({ ...element, content: { ...element.content, fill } })} />}
			{(element.type === 'icon' || element.type === 'social') && (
				<>
					<ChoiceField buttons label="Size" value={element.content.size ?? (element.type === 'social' ? 'sm' : 'md')} options={ICON_SIZE_LABELS} onChange={(size) => onChange({ ...element, content: { ...element.content, size: size as (typeof ICON_SIZES)[number] } } as TPageElement)} />
					<ChoiceField buttons label="Shape behind" value={element.content.shape ?? (element.type === 'social' ? 'circle' : 'none')} options={ICON_SHAPE_LABELS} onChange={(shape) => onChange({ ...element, content: { ...element.content, shape: shape as (typeof ICON_SHAPES)[number] } } as TPageElement)} />
					{(element.content.shape ?? (element.type === 'social' ? 'circle' : 'none')) !== 'none' && (
						<ChoiceField buttons label="Fill" value={element.content.fill ?? 'soft'} options={ICON_FILL_LABELS} onChange={(fill) => onChange({ ...element, content: { ...element.content, fill: fill as (typeof ICON_FILLS)[number] } } as TPageElement)} />
					)}
				</>
			)}
			{COLORED_TYPES.includes(type) && <ChoiceField buttons label="Color" value={settings.color ?? 'default'} options={COLOR_LABELS} onChange={(v) => set({ color: v as TElementSettings['color'] })} />}
		</div>
	);
}

/** Where the element sits: alignment, space, width and the devices it shows on */
/** `row` is set when the element sits in a row: the row then decides where it goes, and the space around it */
export function ElementLayout({ element, onChange, hiddenByColumn = [], row }: TProps & { hiddenByColumn?: readonly string[]; row?: { justify: string; onJustify: (justify: string) => void } }) {
	const { settings } = element;
	const set = (changes: Partial<TElementSettings>) => onChange({ ...settings, ...changes });
	const hidden = settings.hideOn ?? [];

	return (
		<div className="grid gap-4">
			{row ? (
				<>
					<ChoiceField buttons label="Row position" value={row.justify} options={ROW_POSITIONS} onChange={row.onJustify} />
					<p className="text-muted-foreground text-xs">This element is in a row. The row decides where it sits and the space between its elements.</p>
				</>
			) : (
				<>
					<ChoiceField buttons label="Alignment" value={settings.align} options={TEXT_ALIGNMENTS} onChange={(v) => set({ align: v as TElementSettings['align'] })} />
					<ChoiceField buttons label="Space above" value={settings.spaceBefore ?? 'none'} options={SPACE_LABELS} onChange={(v) => set({ spaceBefore: v as TElementSettings['spaceBefore'] })} />
					<ChoiceField buttons label="Space below" value={settings.spaceAfter ?? 'md'} options={SPACE_LABELS} onChange={(v) => set({ spaceAfter: v as TElementSettings['spaceAfter'] })} />
				</>
			)}
			<ChoiceField buttons label="Content width" value={settings.width ?? 'auto'} options={isFit(element) ? WIDTH_LABELS : WIDTH_LABELS.filter(([value]) => value !== 'fit')} onChange={(v) => set({ width: v as TElementSettings['width'] })} />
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
