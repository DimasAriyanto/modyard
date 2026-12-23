'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { COLUMN_CHOICES } from '@/modules/page-builder/elements/choices';
import { ChoiceField, type TChoice } from '@/modules/page-builder/ui/components/editor/choice-field';
import { ImageField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { IconPicker } from '@/modules/page-builder/ui/components/editor/icon-picker';
import type { TFieldsProps } from '../ui-types';
import { patchOf } from '../patch';
import { CARD_LINK_STYLES, CARD_RATIOS, CARD_STYLES, CARD_TONES, CARD_VARIANTS } from './content';

const VARIANT_CHOICES: TChoice[] = CARD_VARIANTS.map((variant) => [variant, { standard: 'Standard', feature: 'Feature' }[variant]]);
const STYLE_CHOICES: TChoice[] = CARD_STYLES.map((style) => [style, { default: 'Light line', outline: 'Strong line', filled: 'Tinted' }[style]]);
const RATIO_CHOICES: TChoice[] = CARD_RATIOS.map((ratio) => [ratio, { video: 'Wide 16:9', square: 'Square', portrait: 'Tall 4:5', wide: 'Banner 21:9' }[ratio]]);
const LINK_CHOICES: TChoice[] = CARD_LINK_STYLES.map((style) => [style, { link: 'Text link', button: 'Button' }[style]]);
const TONE_CHOICES: TChoice[] = CARD_TONES.map((tone) => [tone, { default: 'Plain', muted: 'Soft', primary: 'Brand' }[tone]]);

type TCard = TFieldsProps<'card-grid'>['element']['content']['items'][number];
const BLANK_CARD: TCard = { imageUrl: '', title: '', text: '', linkUrl: '', linkLabel: '' };
const MAX_CARDS = 50;

export function CardFields({ element, onChange }: TFieldsProps<'card-grid'>) {
	const patch = patchOf(onChange);
	const { content } = element;
	const cards = content.items;
	const feature = content.variant === 'feature';
	const setCards = (items: TCard[]) => patch(element, { items });
	const setCard = (index: number, change: Partial<TCard>) => setCards(cards.map((card, i) => (i === index ? { ...card, ...change } : card)));
	const move = (index: number, offset: -1 | 1) => {
		const next = [...cards];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		setCards(next);
	};

	return (
		<>
			<ChoiceField buttons label="Columns" value={String(content.columns)} options={COLUMN_CHOICES} onChange={(value) => patch(element, { columns: Number(value) })} />
			<ChoiceField buttons label="Kind of card" value={content.variant ?? 'standard'} options={VARIANT_CHOICES} onChange={(variant) => patch(element, { variant: variant as (typeof CARD_VARIANTS)[number] })} />
			<ChoiceField buttons label="Look" value={content.cardStyle ?? 'default'} options={STYLE_CHOICES} onChange={(cardStyle) => patch(element, { cardStyle: cardStyle as (typeof CARD_STYLES)[number] })} />
			<ChoiceField label="Picture shape" value={content.ratio ?? 'video'} options={RATIO_CHOICES} onChange={(ratio) => patch(element, { ratio: ratio as (typeof CARD_RATIOS)[number] })} />
			<ChoiceField buttons label="Link shows as" value={content.linkStyle ?? 'link'} options={LINK_CHOICES} onChange={(linkStyle) => patch(element, { linkStyle: linkStyle as (typeof CARD_LINK_STYLES)[number] })} />

			{cards.map((card, index) => (
				<fieldset key={index} className="grid gap-2 rounded-md border p-2">
					<div className="flex items-center gap-1">
						<legend className="text-sm font-medium">Card {index + 1}</legend>
						<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move card ${index + 1} up`}>
							<ArrowUp className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === cards.length - 1} onClick={() => move(index, 1)} aria-label={`Move card ${index + 1} down`}>
							<ArrowDown className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="text-destructive h-7 w-7 p-0" onClick={() => setCards(cards.filter((_, i) => i !== index))} aria-label={`Remove card ${index + 1}`}>
							<Trash2 className="size-4" />
						</Button>
					</div>
					<ImageField label="Image" value={card.imageUrl} onChange={(imageUrl) => setCard(index, { imageUrl })} />
					{feature && (
						<>
							<IconPicker value={card.icon ?? ''} onChange={(icon) => setCard(index, { icon })} />
							<TextField label="Badge" value={card.badge ?? ''} onChange={(badge) => setCard(index, { badge })} />
						</>
					)}
					<TextField label="Title" value={card.title} onChange={(title) => setCard(index, { title })} />
					<TextField label="Text" rows={3} value={card.text} onChange={(text) => setCard(index, { text })} />
					<TextField label="Link" value={card.linkUrl} onChange={(linkUrl) => setCard(index, { linkUrl })} />
					<TextField label="Link label" value={card.linkLabel} onChange={(linkLabel) => setCard(index, { linkLabel })} />
					<ChoiceField buttons label="Colour" value={card.tone ?? 'default'} options={TONE_CHOICES} onChange={(tone) => setCard(index, { tone: tone as (typeof CARD_TONES)[number] })} />
				</fieldset>
			))}
			<Button variant="outline" size="sm" disabled={cards.length >= MAX_CARDS} onClick={() => setCards([...cards, { ...BLANK_CARD }])}>
				<Plus className="mr-1 size-4" />
				Add card
			</Button>
		</>
	);
}
