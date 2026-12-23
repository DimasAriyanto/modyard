import { ListCollapse } from 'lucide-react';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { cn } from '@/libs/utils';
import { RICH_TEXT } from '@/modules/page-builder/elements/look';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { InlineRichText } from '@/modules/page-builder/ui/components/render/inline-rich-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { ItemsField, SwitchField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';
import { answerHtml } from './answer';
import { ACCORDION_MODES, ACCORDION_VARIANTS } from './content';

type TVariant = (typeof ACCORDION_VARIANTS)[number];

const FRAME: Record<TVariant, string> = {
	bordered: 'divide-y divide-current/15 rounded-lg border border-current/15',
	plain: 'divide-y divide-current/15',
	cards: 'space-y-3',
};
const ITEM: Record<TVariant, string> = { bordered: 'px-4 py-3', plain: 'py-3', cards: 'rounded-lg border border-current/15 px-4 py-3' };
const ANSWER = cn(RICH_TEXT, 'mt-2 text-sm leading-relaxed opacity-80');

export const accordionUi = defineUi('accordion', {
	icon: ListCollapse,
	inline: true,
	body: ({ element, inline }) => {
		const items = inline ? element.content.items : element.content.items.filter((item) => item.title.trim());
		if (!items.length) return null;
		const variant = element.content.variant ?? 'bordered';

		return (
			<>
				<div className={cn('text-left', FRAME[variant])}>
					{items.map((item, index) =>
						inline ? (
							// Open and without the toggle, so both the question and the answer can be typed into
							<div key={index} className={cn('relative', ITEM[variant])}>
								<ItemTools controls={inline.items} index={index} />
								<InlineText as="p" single value={item.title} placeholder="Question" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="font-medium" />
								<InlineRichText html={answerHtml(item)} className={ANSWER} active={inline.active} onCommit={(html) => inline.onText(`items.${index}.html`, html)} />
							</div>
						) : (
							// <details> keeps this working without any script; items sharing a name close each other
							<details key={index} name={element.content.mode === 'single' ? element.id : undefined} open={element.content.openFirst && index === 0} className={cn('group', ITEM[variant])}>
								<summary className="cursor-pointer font-medium">{plain(item.title)}</summary>
								<div className={ANSWER} dangerouslySetInnerHTML={{ __html: sanitizeHtml(answerHtml(item)) }} />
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
			<>
				<ChoiceField
					label="Look"
					value={element.content.variant ?? 'bordered'}
					options={[['bordered', 'One frame'], ['plain', 'Lines only'], ['cards', 'A box for each']]}
					onChange={(variant) => patch(element, { variant: variant as TVariant })}
				/>
				<ChoiceField
					buttons
					label="Open at a time"
					value={element.content.mode ?? 'multiple'}
					options={[['multiple', 'Many'], ['single', 'One']]}
					onChange={(mode) => patch(element, { mode: mode as (typeof ACCORDION_MODES)[number] })}
				/>
				<SwitchField label="Open the first one" checked={element.content.openFirst ?? false} onChange={(openFirst) => patch(element, { openFirst })} />
				<p className="text-xs text-muted-foreground">Write the answers on the page, where they can be formatted.</p>
				<ItemsField
					noun="item"
					items={element.content.items.map((item) => ({ ...item, html: item.html ?? '' }))}
					fields={[{ key: 'title', label: 'Title' }]}
					blank={{ title: '', text: '', html: '' }}
					max={50}
					onChange={(items) => patch(element, { items })}
				/>
			</>
		);
	},
});
