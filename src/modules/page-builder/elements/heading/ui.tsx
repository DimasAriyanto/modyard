import { Heading2 } from 'lucide-react';
import { cn } from '@/libs/utils';
import { HEADINGS } from '@/modules/page-builder/elements/look';
import { anchorId } from '@/modules/page-builder/ui/components/render/headings';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const headingUi = defineUi('heading', {
	icon: Heading2,
	colored: true,
	inline: true,
	body: ({ element, inline }) => {
		const Tag = `h${element.content.level}` as 'h1' | 'h2' | 'h3' | 'h4';
		// A size moves the look along the scale; the tag, which search engines read, stays
		const look = Math.min(4, Math.max(1, element.content.level + { sm: 1, base: 0, lg: -1, xl: -2 }[element.settings.textSize ?? 'base'])) as 1 | 2 | 3 | 4;

		if (inline) return <InlineText as={Tag} id={anchorId(element.id)} single value={element.content.text} placeholder="Heading" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={cn('scroll-mt-20', HEADINGS[look])} />;

		return element.content.text ? (
			<Tag id={anchorId(element.id)} className={cn('scroll-mt-20', HEADINGS[look])}>
				{plain(element.content.text)}
			</Tag>
		) : null;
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
			</>
		);
	},
});
