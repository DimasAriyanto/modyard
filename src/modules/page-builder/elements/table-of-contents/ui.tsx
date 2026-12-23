import { ListTree } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';
import { CONTENTS_VARIANTS, DEFAULT_FROM_LEVEL, DEFAULT_TO_LEVEL, HEADING_LEVELS } from './content';
import { outlineOf } from './outline';

const FRAME = { box: 'rounded-lg border border-current/15 p-4', plain: '', line: 'border-l-2 border-current/20 pl-4' } as const;
const INDENT = ['', 'pl-4', 'pl-8', 'pl-12'];

export const tableOfContentsUi = defineUi('table-of-contents', {
	icon: ListTree,
	inline: true,
	body: ({ element, inline, document }) => {
		const { title, variant = 'box', numbered, collapsible, openByDefault } = element.content;
		const from = element.content.fromLevel ?? DEFAULT_FROM_LEVEL;
		const headings = outlineOf(document, from, element.content.toLevel ?? DEFAULT_TO_LEVEL);
		if (!headings.length) return null;

		const list = (
			<ul className="space-y-1 text-sm">
				{headings.map((item) => (
					<li key={item.anchor} className={INDENT[item.level - from]}>
						<a href={`#${item.anchor}`} className="hover:underline">
							{numbered && <span className="mr-2 opacity-60">{item.number}</span>}
							{item.label}
						</a>
					</li>
				))}
			</ul>
		);
		const frame = cn('text-left', FRAME[variant]);

		// On the canvas the title is typed into, so it never folds
		if (inline)
			return (
				<nav aria-label={title || 'Contents'} className={frame}>
					{(title || inline.active) && <InlineText as="p" single value={title} placeholder="Title (optional)" active={inline.active} onCommit={(text) => inline.onText('title', text)} className="mb-2 font-semibold" />}
					{list}
				</nav>
			);

		if (collapsible)
			return (
				<nav aria-label={title || 'Contents'} className={frame}>
					<details open={openByDefault}>
						<summary className="cursor-pointer font-semibold">{title ? plain(title) : 'Contents'}</summary>
						<div className="mt-2">{list}</div>
					</details>
				</nav>
			);

		return (
			<nav aria-label={title || 'Contents'} className={frame}>
				{title && <p className="mb-2 font-semibold">{plain(title)}</p>}
				{list}
			</nav>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		const levels = HEADING_LEVELS.map((level) => [String(level), `H${level}`] as [string, string]);
		const from = element.content.fromLevel ?? DEFAULT_FROM_LEVEL;
		const to = element.content.toLevel ?? DEFAULT_TO_LEVEL;

		return (
			<>
				<TextField label="Title" value={element.content.title} onChange={(title) => patch(element, { title })} />
				<ChoiceField buttons label="Look" value={element.content.variant ?? 'box'} options={[['box', 'Box'], ['plain', 'Plain'], ['line', 'Line']]} onChange={(variant) => patch(element, { variant: variant as (typeof CONTENTS_VARIANTS)[number] })} />
				{/* The range stays valid: a start below the end moves the end along */}
				<ChoiceField buttons label="From heading" value={String(from)} options={levels} onChange={(level) => patch(element, { fromLevel: Number(level), toLevel: Math.max(to, Number(level)) })} />
				<ChoiceField buttons label="To heading" value={String(to)} options={levels} onChange={(level) => patch(element, { toLevel: Number(level), fromLevel: Math.min(from, Number(level)) })} />
				<SwitchField label="Number the headings" checked={element.content.numbered ?? false} onChange={(numbered) => patch(element, { numbered })} />
				<SwitchField label="Title opens and closes the list" checked={element.content.collapsible ?? false} onChange={(collapsible) => patch(element, { collapsible })} />
				{element.content.collapsible && <SwitchField label="Start open" checked={element.content.openByDefault ?? false} onChange={(openByDefault) => patch(element, { openByDefault })} />}
				<p className="text-sm text-muted-foreground">Lists the headings of the page between the two levels.</p>
			</>
		);
	},
});
