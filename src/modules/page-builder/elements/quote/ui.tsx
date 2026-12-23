import { Quote } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';
import { QUOTE_SIDES, QUOTE_VARIANTS } from './content';

/** The line sits on the left unless it is moved; a card has a box instead */
function frame(variant: (typeof QUOTE_VARIANTS)[number] = 'line', side: (typeof QUOTE_SIDES)[number] = 'left') {
	if (variant === 'card') return 'rounded-lg border bg-muted/50 p-6 text-left';

	return side === 'right' ? 'border-r-4 border-current/30 pr-4 text-right' : 'border-l-4 border-current/30 pl-4 text-left';
}

export const quoteUi = defineUi('quote', {
	icon: Quote,
	colored: true,
	sized: true,
	inline: true,
	body: ({ element, inline }) => {
		return element.content.text || inline ? (
			<blockquote className={cn(frame(element.content.variant, element.content.side))}>
				{inline ? (
					<InlineText as="p" value={element.content.text} placeholder="Quote" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={cn('italic whitespace-pre-line', !element.settings.textSize && 'text-lg')} />
				) : (
					<p className={cn('italic whitespace-pre-line', !element.settings.textSize && 'text-lg')}>{plain(element.content.text)}</p>
				)}
				{element.content.author && !element.content.hideAuthor && <footer className="mt-2 text-sm opacity-70">— {element.content.author}</footer>}
			</blockquote>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField label="Quote" rows={4} value={element.content.text} onChange={(text) => patch(element, { text })} />
				<TextField label="Author" value={element.content.author} onChange={(author) => patch(element, { author })} />
				<ChoiceField buttons label="Look" value={element.content.variant ?? 'line'} options={[['line', 'Line'], ['card', 'Card']]} onChange={(variant) => patch(element, { variant: variant as (typeof QUOTE_VARIANTS)[number] })} />
				{(element.content.variant ?? 'line') === 'line' && (
					<ChoiceField buttons label="Line on" value={element.content.side ?? 'left'} options={[['left', 'Left'], ['right', 'Right']]} onChange={(side) => patch(element, { side: side as (typeof QUOTE_SIDES)[number] })} />
				)}
				<SwitchField label="Hide the author" checked={element.content.hideAuthor ?? false} onChange={(hideAuthor) => patch(element, { hideAuthor })} />
			</>
		);
	},
});
