import { MessagesSquare } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { GRID_COLUMNS, Picture } from '@/modules/page-builder/ui/components/render/parts';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const testimonialsUi = defineUi('testimonials', {
	icon: MessagesSquare,
	inline: true,
	body: ({ element, inline }) => {
		const entries = inline ? element.content.items : element.content.items.filter((item) => item.quote.trim());
		return entries.length ? (
			<>
			<div className={cn('grid grid-cols-1 gap-4', GRID_COLUMNS[Math.min(entries.length, 3)])}>
				{entries.map((item, index) => (
					<figure key={index} className="relative flex flex-col gap-4 rounded-lg border border-current/15 p-5 text-left">
						{inline && <ItemTools controls={inline.items} index={index} />}
						<blockquote className="flex-1 whitespace-pre-line">
							“
							{inline ? <InlineText as="span" value={item.quote} placeholder="What they said" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.quote`, text)} /> : plain(item.quote)}”
						</blockquote>
						<figcaption className="flex items-center gap-3">
							{item.imageUrl && <Picture src={item.imageUrl} alt="" className="size-10 rounded-full object-cover" />}
							<div className="text-sm">
								{inline ? (
									<>
										<InlineText as="p" single value={item.name} placeholder="Name" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.name`, text)} className="font-semibold" />
										<InlineText as="p" single value={item.role} placeholder="Role" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.role`, text)} className="opacity-70" />
									</>
								) : (
									<>
										<p className="font-semibold">{plain(item.name)}</p>
										<p className="opacity-70">{plain(item.role)}</p>
									</>
								)}
							</div>
						</figcaption>
					</figure>
				))}
			</div>
			<AddItem controls={inline?.items} label="Add testimonial" />
			</>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<ItemsField
				noun="testimonial"
				items={element.content.items}
				fields={[
					{ key: 'quote', label: 'Quote', kind: 'textarea' },
					{ key: 'name', label: 'Name' },
					{ key: 'role', label: 'Role' },
					{ key: 'imageUrl', label: 'Photo', kind: 'image' },
				]}
				blank={{ quote: '', name: '', role: '', imageUrl: '' }}
				max={50}
				onChange={(items) => patch(element, { items })}
			/>
		);
	},
});
