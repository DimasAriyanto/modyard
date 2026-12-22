import { Grid3x3 } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { GRID_COLUMNS } from '@/modules/page-builder/ui/components/render/parts';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { COLUMN_CHOICES } from '@/modules/page-builder/elements/choices';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const infoGridUi = defineUi('info-grid', {
	icon: Grid3x3,
	inline: true,
	body: ({ element, inline }) => {
		const entries = inline ? element.content.items : element.content.items.filter((item) => item.label.trim() || item.value.trim());
		return entries.length ? (
			<>
			<dl className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[element.content.columns])}>
				{entries.map((item, index) => (
					<div key={index} className="relative rounded-lg border border-current/15 p-4">
						{inline ? (
							<>
								<ItemTools controls={inline.items} index={index} />
								<InlineText as="dt" single value={item.label} placeholder="Label" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.label`, text)} className="text-sm opacity-70" />
								<InlineText as="dd" single value={item.value} placeholder="Value" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.value`, text)} className="mt-1 text-xl font-semibold" />
							</>
						) : (
							<>
								<dt className="text-sm opacity-70">{plain(item.label)}</dt>
								<dd className="mt-1 text-xl font-semibold">{plain(item.value)}</dd>
							</>
						)}
					</div>
				))}
			</dl>
			<AddItem controls={inline?.items} />
			</>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<ChoiceField buttons label="Columns" value={String(element.content.columns)} options={COLUMN_CHOICES} onChange={(v) => patch(element, { columns: Number(v) })} />
				<ItemsField
					noun="entry"
					items={element.content.items}
					fields={[{ key: 'label', label: 'Label' }, { key: 'value', label: 'Value' }]}
					blank={{ label: '', value: '' }}
					max={50}
					onChange={(items) => patch(element, { items })}
				/>
			</>
		);
	},
});
