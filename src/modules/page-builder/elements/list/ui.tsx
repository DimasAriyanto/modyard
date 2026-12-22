import { List } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, listKeys } from '@/modules/page-builder/ui/components/render/item-controls';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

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
		const Tag = element.content.ordered ? 'ol' : 'ul';
		return (
			<>
				<Tag className={cn('space-y-1 pl-5 text-left', element.content.ordered ? 'list-decimal' : 'list-disc', align !== 'left' && 'inline-block')}>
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
				<SwitchField label="Numbered" checked={element.content.ordered} onChange={(ordered) => patch(element, { ordered })} />
			</>
		);
	},
});
