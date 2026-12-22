import { CodeXml } from 'lucide-react';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const preformattedUi = defineUi('preformatted', {
	icon: CodeXml,
	inline: true,
	body: ({ element, inline }) => {
		if (inline) return <InlineText as="pre" icons={false} value={element.content.text} placeholder="Code or fixed text" active={inline.active} onCommit={(text) => inline.onText('text', text)} className="overflow-x-auto rounded-lg border border-current/15 bg-current/5 p-4 text-left font-mono text-sm" />;

		return element.content.text ? (
			<pre className="overflow-x-auto rounded-lg border border-current/15 bg-current/5 p-4 text-left font-mono text-sm">{element.content.text}</pre>
		) : null;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return <TextField label="Text, shown exactly as typed" rows={10} value={element.content.text} onChange={(text) => patch(element, { text })} />;
	},
});
