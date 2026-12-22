import { Quote } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const quoteUi = defineUi('quote', {
	icon: Quote,
	colored: true,
	sized: true,
	inline: true,
	body: ({ element, inline }) => {
		return element.content.text || inline ? (
			<blockquote className="border-l-4 border-current/30 pl-4 text-left">
				{inline ? (
					<InlineText as="p" value={element.content.text} placeholder="Quote" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={cn('italic whitespace-pre-line', !element.settings.textSize && 'text-lg')} />
				) : (
					<p className={cn('italic whitespace-pre-line', !element.settings.textSize && 'text-lg')}>{plain(element.content.text)}</p>
				)}
				{element.content.author && <footer className="mt-2 text-sm opacity-70">— {element.content.author}</footer>}
			</blockquote>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField label="Quote" rows={4} value={element.content.text} onChange={(text) => patch(element, { text })} />
				<TextField label="Author" value={element.content.author} onChange={(author) => patch(element, { author })} />
			</>
		);
	},
});
