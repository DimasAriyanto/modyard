import { Heading2 } from 'lucide-react';
import { Icon, type IconName } from '@/components/icon';
import { cn } from '@/libs/utils';
import { HEADINGS } from '@/modules/page-builder/elements/look';
import { anchorId } from '@/modules/page-builder/ui/components/render/headings';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { IconPicker } from '@/modules/page-builder/ui/components/editor/icon-picker';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

const LINE_HEIGHTS = { tight: 'leading-tight', normal: 'leading-normal', relaxed: 'leading-relaxed' } as const;

/** The highlighted words in the main colour. Without a match the heading is shown as it is */
function highlighted(value: string, phrase: string | undefined) {
	const at = phrase ? value.indexOf(phrase) : -1;
	if (!phrase || at < 0) return plain(value);

	return (
		<>
			{plain(value.slice(0, at))}
			<span className="text-primary">{phrase}</span>
			{plain(value.slice(at + phrase.length))}
		</>
	);
}

export const headingUi = defineUi('heading', {
	icon: Heading2,
	colored: true,
	inline: true,
	body: ({ element, inline }) => {
		const Tag = `h${element.content.level}` as 'h1' | 'h2' | 'h3' | 'h4';
		// A size moves the look along the scale; the tag, which search engines read, stays
		const look = Math.min(4, Math.max(1, element.content.level + { sm: 1, base: 0, lg: -1, xl: -2 }[element.settings.textSize ?? 'base'])) as 1 | 2 | 3 | 4;

		const className = cn('scroll-mt-20', HEADINGS[look], element.content.lineHeight && LINE_HEIGHTS[element.content.lineHeight]);
		const icon = element.content.icon ? <Icon name={element.content.icon as IconName} className="size-[1em] shrink-0 text-primary" aria-hidden /> : null;
		const wrap = (heading: React.ReactNode) =>
			icon ? (
				<div className={cn('flex gap-3', element.settings.align === 'center' && 'justify-center', element.settings.align === 'right' && 'justify-end')}>
					<span className={cn('mt-[0.2em]', HEADINGS[look])}>{icon}</span>
					{heading}
				</div>
			) : (
				heading
			);

		if (inline) return wrap(<InlineText as={Tag} id={anchorId(element.id)} single value={element.content.text} placeholder="Heading" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={className} />);

		return element.content.text
			? wrap(
					<Tag id={anchorId(element.id)} className={className}>
						{highlighted(element.content.text, element.content.highlight)}
					</Tag>,
				)
			: null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField label="Text" value={element.content.text} onChange={(text) => patch(element, { text })} />
				<ChoiceField
					buttons
					label="Level"
					value={String(element.content.level)}
					options={[['1', 'H1'], ['2', 'H2'], ['3', 'H3'], ['4', 'H4']]}
					onChange={(level) => patch(element, { level: Number(level) })}
				/>
				<TextField label="Highlighted words" hint="Words from the text that take the main colour" value={element.content.highlight ?? ''} onChange={(highlight) => patch(element, { highlight })} />
				<IconPicker value={element.content.icon ?? ''} onChange={(icon) => patch(element, { icon })} />
				<ChoiceField
					buttons
					label="Line height"
					value={element.content.lineHeight ?? 'normal'}
					options={[['tight', 'Tight'], ['normal', 'Normal'], ['relaxed', 'Relaxed']]}
					onChange={(lineHeight) => patch(element, { lineHeight: lineHeight as 'tight' | 'normal' | 'relaxed' })}
				/>
			</>
		);
	},
});
