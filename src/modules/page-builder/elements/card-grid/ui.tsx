import { LayoutGrid } from 'lucide-react';
import { cn } from '@/libs/utils';
import { AddItem, ItemTools } from '@/modules/page-builder/ui/components/render/item-controls';
import { Card, GRID_COLUMNS } from '@/modules/page-builder/ui/components/render/parts';
import { defineUi } from '../ui-types';
import { CardFields } from './card-fields';

export const cardGridUi = defineUi('card-grid', {
	icon: LayoutGrid,
	inline: true,
	body: ({ element, inline }) => {
		const { variant, cardStyle, ratio, linkStyle } = element.content;
		const look = { variant, cardStyle, ratio, linkStyle };
		const cards = inline ? element.content.items : element.content.items.filter((item) => item.title.trim() || item.imageUrl);
		return cards.length ? (
			<>
			<div className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[element.content.columns])}>
				{cards.map((item, index) =>
					inline ? (
						<div key={index} className="relative">
							<ItemTools controls={inline.items} index={index} />
							<Card {...item} look={look} inline={{ active: inline.active, onText: (field, text) => inline.onText(`items.${index}.${field}`, text) }} />
						</div>
					) : (
						<Card key={index} {...item} look={look} />
					),
				)}
			</div>
			<AddItem controls={inline?.items} label="Add card" />
			</>
		) : null;
	},
	Fields: (props) => <CardFields {...props} />,
});
