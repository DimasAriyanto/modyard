import { ArrowDown, ArrowRight, ListOrdered } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const pipelineUi = defineUi('pipeline', {
	icon: ListOrdered,
	inline: true,
	body: ({ element, inline }) => {
		const steps = inline ? element.content.items : element.content.items.filter((item) => item.title.trim());
		const horizontal = element.content.direction === 'horizontal';
		return steps.length ? (
			<>
			<ol className={cn('flex flex-col gap-4 text-left', horizontal && '@2xl:flex-row')}>
				{steps.map((step, index) => (
					<li key={index} className={cn('relative flex flex-1 gap-3', horizontal && '@2xl:flex-col')}>
						{inline && <ItemTools controls={inline.items} index={index} />}
						<span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-current/30 text-sm font-semibold">{index + 1}</span>
						<div>
							{inline ? (
								<>
									<InlineText as="p" single value={step.title} placeholder="Step" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="font-semibold" />
									{(step.text || inline.active) && (
										<InlineText as="p" value={step.text} placeholder="Description" active={inline.active} onCommit={(text) => inline.onText(`items.${index}.text`, text)} className="mt-1 text-sm whitespace-pre-line opacity-80" />
									)}
								</>
							) : (
								<>
									<p className="font-semibold">{plain(step.title)}</p>
									{step.text && <p className="mt-1 text-sm whitespace-pre-line opacity-80">{plain(step.text)}</p>}
								</>
							)}
						</div>
					</li>
				))}
			</ol>
			<AddItem controls={inline?.items} label="Add step" />
			</>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<ChoiceField
					buttons
					label="Direction"
					value={element.content.direction}
					options={[['horizontal', 'Side by side', ArrowRight], ['vertical', 'Top to bottom', ArrowDown]]}
					onChange={(direction) => patch(element, { direction: direction as 'horizontal' | 'vertical' })}
				/>
				<ItemsField
					noun="step"
					items={element.content.items}
					fields={[{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', kind: 'textarea' }]}
					blank={{ title: '', text: '' }}
					max={50}
					onChange={(items) => patch(element, { items })}
				/>
			</>
		);
	},
});
