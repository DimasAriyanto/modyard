import { ListCollapse } from 'lucide-react';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const accordionUi = defineUi('accordion', {
	icon: ListCollapse,
	inline: true,
	body: ({ element, inline }) => {
		const items = inline ? element.content.items : element.content.items.filter((item) => item.title.trim());
		if (!items.length) return null;
		return (
			<>
			<div className="divide-y divide-current/15 rounded-lg border border-current/15 text-left">
				{items.map((item, index) =>
					inline ? (
						// Open and without the toggle, so both the question and the answer can be typed into
						<div key={index} className="relative px-4 py-3">
							<ItemTools controls={inline.items} index={index} />
							<InlineText as="p" single value={item.title} placeholder="Question" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="font-medium" />
							<InlineText as="p" value={item.text} placeholder="Answer" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.text`, text)} className="mt-2 text-sm leading-relaxed whitespace-pre-line opacity-80" />
						</div>
					) : (
						// <details> keeps this working without any script
						<details key={index} className="group px-4 py-3">
							<summary className="cursor-pointer font-medium">{plain(item.title)}</summary>
							<p className="mt-2 text-sm leading-relaxed whitespace-pre-line opacity-80">{plain(item.text)}</p>
						</details>
					),
				)}
			</div>
			<AddItem controls={inline?.items} label="Add question" />
			</>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<ItemsField
				noun="item"
				items={element.content.items}
				fields={[{ key: 'title', label: 'Title' }, { key: 'text', label: 'Content', kind: 'textarea' }]}
				blank={{ title: '', text: '' }}
				max={50}
				onChange={(items) => patch(element, { items })}
			/>
		);
	},
});
