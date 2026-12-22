import { ListTree } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { withoutIcons } from '@/components/inline-icon';
import { anchorId, textHeadings } from '@/modules/page-builder/ui/components/render/headings';
import { flattenElements } from '@/modules/page-builder/contracts';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const tableOfContentsUi = defineUi('table-of-contents', {
	icon: ListTree,
	inline: true,
	body: ({ element, inline, document }) => {
		const headings = document.sections
			.flatMap((section) => section.columns.flatMap((column) => flattenElements(column.elements)))
			.flatMap((item) => {
				if (item.type === 'text') return textHeadings(item.content.html, item.id);

				return item.type === 'heading' && item.content.level > 1 && item.content.text ? [{ anchor: anchorId(item.id), level: item.content.level, label: withoutIcons(item.content.text) }] : [];
			});
		return headings.length ? (
			<nav aria-label={element.content.title || 'Contents'} className="rounded-lg border border-current/15 p-4 text-left">
				{inline && (element.content.title || inline.active) ? (
					<InlineText as="p" single value={element.content.title} placeholder="Title (optional)" active={inline.active} onCommit={(text) => inline.onText('title', text)} className="mb-2 font-semibold" />
				) : (
					!inline && element.content.title && <p className="mb-2 font-semibold">{plain(element.content.title)}</p>
				)}
				<ul className="space-y-1 text-sm">
					{headings.map((item) => (
						<li key={item.anchor} className={cn(item.level === 3 && 'pl-4', item.level === 4 && 'pl-8')}>
							<a href={`#${item.anchor}`} className="hover:underline">{item.label}</a>
						</li>
					))}
				</ul>
			</nav>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField label="Title" value={element.content.title} onChange={(title) => patch(element, { title })} />
				<p className="text-sm text-muted-foreground">Lists the page&apos;s headings of level 2 and below.</p>
			</>
		);
	},
});
