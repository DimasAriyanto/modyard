'use client';

import { ArrowDown, ArrowUp, FileDown, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MediaPicker } from '@/components/media-picker';
import { mediaAddress } from '@/contracts/media';
import { ChoiceField, type TChoice } from '@/modules/page-builder/ui/components/editor/choice-field';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import type { TFieldsProps } from '../ui-types';
import { patchOf } from '../patch';
import { BUTTON_DIRECTIONS, BUTTON_GAPS, BUTTON_SIZES, BUTTON_VARIANTS, MAX_MORE_BUTTONS, type TButtonVariant, type TMoreButton } from './content';

const VARIANT_CHOICES: TChoice[] = BUTTON_VARIANTS.map((variant) => [variant, { primary: 'Filled', secondary: 'Soft', outline: 'Outline', ghost: 'Ghost', link: 'Link' }[variant]]);
const SIZE_CHOICES: TChoice[] = BUTTON_SIZES.map((size) => [size, { sm: 'Small', md: 'Medium', lg: 'Large' }[size]]);
const DIRECTION_CHOICES: TChoice[] = BUTTON_DIRECTIONS.map((direction) => [direction, { row: 'Side by side', stack: 'Stacked' }[direction]]);
const GAP_CHOICES: TChoice[] = BUTTON_GAPS.map((gap) => [gap, { sm: 'Close', md: 'Normal', lg: 'Wide' }[gap]]);

const BLANK_BUTTON: TMoreButton = { label: 'Button', url: '', variant: 'outline', newTab: false };

/** One button: its words, where it goes, how it looks, and whether it saves a file */
function OneButton({ value, onChange }: { value: TMoreButton; onChange: (change: Partial<TMoreButton>) => void }) {
	return (
		<>
			<TextField label="Label" value={value.label} onChange={(label) => onChange({ label })} />
			<TextField label="Link" value={value.url} onChange={(url) => onChange({ url })} />
			<MediaPicker onPick={([asset]) => asset && onChange({ url: mediaAddress(asset), download: true, newTab: false })}>
				<Button type="button" variant="outline" size="sm" className="justify-self-start">
					<FileDown className="mr-1 size-4" />
					Choose a file
				</Button>
			</MediaPicker>
			<ChoiceField buttons label="Style" value={value.variant} options={VARIANT_CHOICES} onChange={(variant) => onChange({ variant: variant as TButtonVariant })} />
			<SwitchField label="Save the file instead of opening it" checked={!!value.download} onChange={(download) => onChange({ download })} />
			<SwitchField label="Open in a new tab" checked={value.newTab} onChange={(newTab) => onChange({ newTab })} />
		</>
	);
}

export function ButtonFields({ element, onChange }: TFieldsProps<'button'>) {
	const patch = patchOf(onChange);
	const { content } = element;
	const more = content.moreButtons ?? [];
	const setMore = (moreButtons: TMoreButton[]) => patch(element, { moreButtons });
	const move = (index: number, offset: -1 | 1) => {
		const next = [...more];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		setMore(next);
	};

	return (
		<>
			<OneButton
				value={{ label: content.label, url: content.url, variant: content.variant, newTab: content.newTab, download: content.download }}
				onChange={(change) => patch(element, change)}
			/>

			{more.map((button, index) => (
				<fieldset key={index} className="grid gap-3 rounded-md border p-2">
					<div className="flex items-center gap-1">
						<legend className="text-sm font-medium">Button {index + 2}</legend>
						<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move button ${index + 2} up`}>
							<ArrowUp className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === more.length - 1} onClick={() => move(index, 1)} aria-label={`Move button ${index + 2} down`}>
							<ArrowDown className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="text-destructive h-7 w-7 p-0" onClick={() => setMore(more.filter((_, i) => i !== index))} aria-label={`Remove button ${index + 2}`}>
							<Trash2 className="size-4" />
						</Button>
					</div>
					<OneButton value={button} onChange={(change) => setMore(more.map((item, i) => (i === index ? { ...item, ...change } : item)))} />
				</fieldset>
			))}
			<Button variant="outline" size="sm" disabled={more.length >= MAX_MORE_BUTTONS} onClick={() => setMore([...more, { ...BLANK_BUTTON }])}>
				<Plus className="mr-1 size-4" />
				Add button
			</Button>

			<ChoiceField buttons label="Size" value={content.size ?? 'md'} options={SIZE_CHOICES} onChange={(size) => patch(element, { size: size as (typeof BUTTON_SIZES)[number] })} />
			{more.length > 0 && (
				<>
					<ChoiceField buttons label="Buttons sit" value={content.direction ?? 'row'} options={DIRECTION_CHOICES} onChange={(direction) => patch(element, { direction: direction as (typeof BUTTON_DIRECTIONS)[number] })} />
					<ChoiceField buttons label="Space between" value={content.gap ?? 'md'} options={GAP_CHOICES} onChange={(gap) => patch(element, { gap: gap as (typeof BUTTON_GAPS)[number] })} />
				</>
			)}
		</>
	);
}
