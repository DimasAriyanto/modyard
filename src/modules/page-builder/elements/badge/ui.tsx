import { Badge } from 'lucide-react';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';

const LOOK = 'inline-flex rounded-full border border-current/30 px-3 py-1 text-xs font-medium';

export const badgeUi = defineUi('badge', {
	icon: Badge,
	colored: true,
	inline: true,
	body: ({ element, inline }) => {
		if (inline) return <InlineText as="span" single value={element.content.text} placeholder="Badge" active={inline.active} onCommit={(text) => inline.onText('text', text)} className={LOOK} />;

		return element.content.text ? <span className={LOOK}>{plain(element.content.text)}</span> : null;
	},
	Fields: ({ element, onChange }) => <TextField label="Text" value={element.content.text} onChange={(text) => onChange({ ...element, content: { ...element.content, text } })} />,
});
