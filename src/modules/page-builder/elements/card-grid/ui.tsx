import { LayoutGrid } from 'lucide-react';
import { cn } from '@/libs/utils';
import { COLUMN_CHOICES } from '@/modules/page-builder/elements/choices';
import { AddItem, ItemTools } from '@/modules/page-builder/ui/components/render/item-controls';
import { Card, GRID_COLUMNS } from '@/modules/page-builder/ui/components/render/parts';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const cardGridUi = defineUi('card-grid', {
	icon: LayoutGrid,
	inline: true,
	body: ({ element, inline }) => {
		const cards = inline ? element.content.items : element.content.items.filter((item) => item.title.trim() || item.imageUrl);
		return cards.length ? (
			<>
			<div className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[element.content.columns])}>
				{cards.map((item, index) =>
					inline ? (
						<div key={index} className="relative">
							<ItemTools controls={inline.items} index={index} />
							<Card {...item} inline={{ active: inline.active, onText: (field, text) => inline.onText(`items.${index}.${field}`, text) }} />
						</div>
					) : (
						<Card key={index} {...item} />
					),
				)}
			</div>
			<AddItem controls={inline?.items} label="Add card" />
			</>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<ChoiceField buttons label="Columns" value={String(element.content.columns)} options={COLUMN_CHOICES} onChange={(v) => patch(element, { columns: Number(v) })} />
				<ItemsField
					noun="card"
					items={element.content.items}
					fields={[
						{ key: 'imageUrl', label: 'Image', kind: 'image' },
						{ key: 'title', label: 'Title' },
						{ key: 'text', label: 'Text', kind: 'textarea' },
						{ key: 'linkUrl', label: 'Link' },
						{ key: 'linkLabel', label: 'Link label' },
					]}
					blank={{ imageUrl: '', title: '', text: '', linkUrl: '', linkLabel: '' }}
					max={50}
					onChange={(items) => patch(element, { items })}
				/>
			</>
		);
	},
});
