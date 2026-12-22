import { FileText } from 'lucide-react';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { RICH_TEXT } from '@/modules/page-builder/elements/look';
import { InlineRichText } from '@/modules/page-builder/ui/components/render/inline-rich-text';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const richTextUi = defineUi('rich-text', {
	icon: FileText,
	colored: true,
	sized: true,
	inline: true,
	body: ({ element, inline }) => {
		if (inline) return <InlineRichText html={element.content.html} className={RICH_TEXT} active={inline.active} onCommit={(html) => inline.onText('html', html)} />;

		return element.content.html.replace(/<p[^>]*><\/p>/g, '') ? (
			<div className={RICH_TEXT} dangerouslySetInnerHTML={{ __html: sanitizeHtml(element.content.html) }} />
		) : null;
	},
	// Keyed because the editor reads its content only when it mounts
	Fields: ({ element, onChange }) => <RichTextEditor key={element.id} content={element.content.html} onChange={(html) => patchOf(onChange)(element, { html })} />,
});
