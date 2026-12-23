/** The answer of an accordion item as HTML. Server-safe: the server cleans it and the page draws it */
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export function answerHtml(item: { text: string; html?: string }): string {
	if (item.html && item.html.replace(/<p[^>]*><\/p>/g, '').trim()) return item.html;
	if (!item.text.trim()) return '';

	// Plain answers keep their line breaks, as they did before answers could be formatted
	return `<p>${item.text.replace(/[&<>"]/g, (char) => ESCAPES[char]).replace(/\n/g, '<br>')}</p>`;
}
