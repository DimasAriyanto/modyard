import { Type } from 'lucide-react';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { RICH_TEXT } from '@/modules/page-builder/elements/look';
import { withHeadingIds } from '@/modules/page-builder/ui/components/render/headings';
import { hasInlineIcons, htmlWithIcons } from '@/modules/page-builder/ui/components/render/html-with-icons';
import { InlineRichText } from '@/modules/page-builder/ui/components/render/inline-rich-text';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

const textIsEmpty = (html: string) => !html.replace(/<p[^>]*><\/p>/g, '').trim();

export const textUi = defineUi('text', {
	icon: Type,
	colored: true,
	sized: true,
	inline: true,
	body: ({ element, inline }) => {
		if (inline) return <InlineRichText html={element.content.html} className={RICH_TEXT} active={inline.active} onCommit={(html) => inline.onText('html', html)} />;

		if (textIsEmpty(element.content.html)) return null;
		const html = withHeadingIds(sanitizeHtml(element.content.html), element.id);

		// Icons are not HTML, so a text that has them is built from elements
		return hasInlineIcons(html) ? <div className={RICH_TEXT}>{htmlWithIcons(html)}</div> : <div className={RICH_TEXT} dangerouslySetInnerHTML={{ __html: html }} />;
	},
	// Keyed because the editor reads its content only when it mounts
	Fields: ({ element, onChange }) => <RichTextEditor key={element.id} content={element.content.html} onChange={(html) => patchOf(onChange)(element, { html })} />,
});
