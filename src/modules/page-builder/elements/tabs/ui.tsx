import { PanelTop } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { cn } from '@/libs/utils';
import { RICH_TEXT } from '@/modules/page-builder/elements/look';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { InlineRichText } from '@/modules/page-builder/ui/components/render/inline-rich-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { ItemsField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';
import { MAX_TABS, TABS_VARIANTS } from './content';

type TVariant = (typeof TABS_VARIANTS)[number];

const LIST: Record<TVariant, string> = {
	pills: '',
	underline: 'h-auto w-full justify-start gap-4 rounded-none border-b border-current/15 bg-transparent p-0',
};
const TRIGGER: Record<TVariant, string> = {
	pills: '',
	underline: 'rounded-none border-b-2 border-transparent bg-transparent px-1 pb-2 shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none',
};
const PANEL = cn(RICH_TEXT, 'mt-4 text-left');

export const tabsUi = defineUi('tabs', {
	icon: PanelTop,
	inline: true,
	body: ({ element, inline }) => {
		const items = inline ? element.content.items : element.content.items.filter((item) => item.title.trim());
		if (!items.length) return null;
		const variant = element.content.variant ?? 'pills';

		if (inline) {
			// Every tab open one under the other, so each title and content can be typed into
			return (
				<>
					<div className="space-y-4 text-left">
						{items.map((item, index) => (
							<div key={index} className="relative rounded-lg border border-dashed border-current/25 p-3">
								<ItemTools controls={inline.items} index={index} />
								<InlineText as="p" single value={item.title} placeholder="Tab title" {...focusOf(inline.items, index)} active={inline.active} onCommit={(text) => inline.onText(`items.${index}.title`, text)} className="font-medium" />
								<InlineRichText html={item.html} className={cn(RICH_TEXT, 'mt-2 text-sm')} active={inline.active} onCommit={(html) => inline.onText(`items.${index}.html`, html)} />
							</div>
						))}
					</div>
					<AddItem controls={inline.items} label="Add tab" />
				</>
			);
		}

		// The first tab is drawn on the server, so the page reads the same before any script runs
		return (
			<Tabs defaultValue="0" className="text-left">
				<TabsList className={cn('max-w-full overflow-x-auto', LIST[variant])}>
					{items.map((item, index) => (
						<TabsTrigger key={index} value={String(index)} className={TRIGGER[variant]}>
							{plain(item.title)}
						</TabsTrigger>
					))}
				</TabsList>
				{items.map((item, index) => (
					<TabsContent key={index} value={String(index)}>
						<div className={PANEL} dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.html) }} />
					</TabsContent>
				))}
			</Tabs>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<ChoiceField
					buttons
					label="Look"
					value={element.content.variant ?? 'pills'}
					options={[['pills', 'Strip'], ['underline', 'Line']]}
					onChange={(variant) => patch(element, { variant: variant as TVariant })}
				/>
				<p className="text-xs text-muted-foreground">Write the content of each tab on the page, where it can be formatted.</p>
				<ItemsField
					noun="tab"
					items={element.content.items}
					fields={[{ key: 'title', label: 'Title' }]}
					blank={{ title: '', html: '' }}
					max={MAX_TABS}
					onChange={(items) => patch(element, { items })}
				/>
			</>
		);
	},
});
