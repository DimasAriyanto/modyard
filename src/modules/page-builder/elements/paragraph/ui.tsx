import { Pilcrow } from 'lucide-react';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const paragraphUi = defineUi('paragraph', {
	icon: Pilcrow,
	colored: true,
	sized: true,
	inline: true,
	body: ({ element, inline }) => {
		if (inline) return <InlineText as="p" value={element.content.text} placeholder="Write something" active={inline.active} onCommit={(text) => inline.onText('text', text)} className="leading-relaxed whitespace-pre-line" />;

		return element.content.text ? <p className="leading-relaxed whitespace-pre-line">{plain(element.content.text)}</p> : null;
	},
	Fields: ({ element, onChange }) => <TextField label="Text" rows={6} value={element.content.text} onChange={(text) => patchOf(onChange)(element, { text })} />,
});
