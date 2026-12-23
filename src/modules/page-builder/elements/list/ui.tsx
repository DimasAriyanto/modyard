import { List } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, listKeys } from '@/modules/page-builder/ui/components/render/item-controls';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { LIST_MARKERS, LIST_SPACINGS, isNumbered, markerOf, type TListMarker } from './content';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

const MARKER_CLASS: Record<TListMarker, string> = {
	disc: 'list-disc',
	circle: 'list-[circle]',
	square: 'list-[square]',
	decimal: 'list-decimal',
	alpha: 'list-[lower-alpha]',
	roman: 'list-[lower-roman]',
};
const SPACING_CLASS = { tight: 'space-y-0', normal: 'space-y-1', loose: 'space-y-3' } as const;
const MARKER_LABELS: Record<TListMarker, string> = { disc: 'Dot', circle: 'Circle', square: 'Square', decimal: '1, 2, 3', alpha: 'a, b, c', roman: 'i, ii, iii' };

export const listUi = defineUi('list', {
	icon: List,
	colored: true,
	sized: true,
	inline: true,
	body: ({ element, inline }) => {
		const { align } = element.settings;
		// On the canvas every item is shown, even an empty one, so it can be typed into
		const items = inline ? element.content.items : element.content.items.filter((item) => item.trim());
		if (!items.length) return null;
		const marker = markerOf(element.content);
		const Tag = isNumbered(marker) ? 'ol' : 'ul';
		return (
			<>
				<Tag className={cn('pl-5 text-left', SPACING_CLASS[element.content.spacing ?? 'normal'], MARKER_CLASS[marker], align !== 'left' && 'inline-block')}>
					{items.map((item, index) =>
						inline ? (
							<li key={index} className="relative">
								<InlineText as="span" single value={item} placeholder="List item" active={inline.active} onCommit={(text) => inline.onText(`items.${index}`, text)} className="block" {...listKeys(inline.items, index)} />
								<ItemTools controls={inline.items} index={index} />
							</li>
						) : (
							<li key={index}>{plain(item)}</li>
						),
					)}
				</Tag>
				<AddItem controls={inline?.items} />
			</>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField
					label="Items, one per line"
					rows={6}
					value={element.content.items.join('\n')}
					onChange={(value) => patch(element, { items: value.split('\n') })}
				/>
				<ChoiceField label="Marker" value={markerOf(element.content)} options={LIST_MARKERS.map((marker) => [marker, MARKER_LABELS[marker]])} onChange={(marker) => patch(element, { marker: marker as TListMarker, ordered: isNumbered(marker as TListMarker) })} />
				<ChoiceField buttons label="Spacing" value={element.content.spacing ?? 'normal'} options={LIST_SPACINGS.map((spacing) => [spacing, spacing[0].toUpperCase() + spacing.slice(1)])} onChange={(spacing) => patch(element, { spacing: spacing as (typeof LIST_SPACINGS)[number] })} />
			</>
		);
	},
});
