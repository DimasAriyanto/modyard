/**
 * Heading, Paragraph and Rich text became one element: Text, whose content is HTML.
 * Pure functions, used when a document is saved and by the data upgrade of the module.
 */
import { mapElements, type TPageDocument, type TPageElement } from './contracts';

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The icon marks of a plain text become the icons of a Text, which are empty spans that name them */
const withIcons = (escaped: string) => escaped.replace(/\[\[icon:([A-Za-z0-9]{1,60})\]\]/g, '<span data-icon="$1"></span>');

/** Plain text as HTML: a blank line starts a paragraph, a single line break stays one */
function paragraphsHtml(text: string) {
	return text
		.split(/\n{2,}/)
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => `<p>${withIcons(escapeHtml(part)).replace(/\n/g, '<br>')}</p>`)
		.join('');
}

/** The Text element that looks like the given Heading, Paragraph or Rich text; any other element is returned as it is */
export function toTextElement(element: TPageElement): TPageElement {
	switch (element.type) {
		case 'heading': {
			const { text, level } = element.content;

			return { ...element, type: 'text', content: { html: text.trim() ? `<h${level}>${withIcons(escapeHtml(text))}</h${level}>` : '' } };
		}
		case 'paragraph':
			return { ...element, type: 'text', content: { html: paragraphsHtml(element.content.text) } };
		case 'rich-text':
			return { ...element, type: 'text', content: { html: element.content.html } };
		default:
			return element;
	}
}

export function convertDocumentText(document: TPageDocument): TPageDocument {
	return {
		...document,
		sections: document.sections.map((section) => ({
			...section,
			columns: section.columns.map((column) => ({ ...column, elements: mapElements(column.elements, toTextElement) })),
		})),
	};
}
