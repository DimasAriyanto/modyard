/** Draws the HTML of a text that has icons in it. Plain HTML cannot hold an icon, so the page is built from React elements instead */
import { createElement, type CSSProperties, type ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icon';
import { INLINE_ICON_CLASS, INLINE_ICON_NAME } from '@/components/inline-icon';

export const hasInlineIcons = (html: string) => html.includes('data-icon=');

const VOID = new Set(['br', 'img']);
// What the sanitizer lets through, and the attribute each one is known by in React
const TAGS = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'img']);
const ATTRIBUTES: Record<string, string> = { href: 'href', title: 'title', target: 'target', rel: 'rel', src: 'src', alt: 'alt', id: 'id' };

const decode = (value: string) => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

const styleOf = (css: string): CSSProperties => {
	const style: Record<string, string> = {};
	for (const rule of css.split(';')) {
		const [name, ...rest] = rule.split(':');
		const value = rest.join(':').trim();
		if (name?.trim() && value) style[name.trim().replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value;
	}
	return style;
};

const TOKEN = /<(\/)?([a-z][a-z0-9]*)((?:\s+[a-z-]+="[^"]*")*)\s*(\/)?>|([^<]+)/gi;
const ATTRIBUTE = /([a-z-]+)="([^"]*)"/gi;

type TNode = { tag: string; props: Record<string, unknown>; children: ReactNode[] };

/** Expects HTML that is already sanitized: double-quoted attributes, escaped text and only the tags above */
export function htmlWithIcons(html: string): ReactNode {
	const root: TNode = { tag: '', props: {}, children: [] };
	const stack = [root];
	let key = 0;
	const close = (node: TNode) => createElement(node.tag, { ...node.props, key: key++ }, ...(VOID.has(node.tag) ? [] : node.children));

	for (const match of html.matchAll(TOKEN)) {
		const [, closing, tag, rawAttributes = '', selfClosing, text] = match;
		const parent = stack[stack.length - 1];

		if (text !== undefined) {
			parent.children.push(decode(text));
			continue;
		}

		const name = tag.toLowerCase();
		if (closing) {
			// Only a tag that was opened can be closed
			if (stack.length > 1 && stack[stack.length - 1].tag === name) {
				const done = stack.pop() as TNode;
				stack[stack.length - 1].children.push(close(done));
			}
			continue;
		}

		const attributes: Record<string, string> = {};
		for (const [, attribute, value] of rawAttributes.matchAll(ATTRIBUTE)) attributes[attribute.toLowerCase()] = decode(value);

		if (name === 'span') {
			const icon = attributes['data-icon'];
			if (icon && INLINE_ICON_NAME.test(icon)) parent.children.push(<Icon key={key++} name={icon as IconName} className={INLINE_ICON_CLASS} aria-hidden />);
			continue;
		}
		if (!TAGS.has(name)) continue;

		const props: Record<string, unknown> = {};
		for (const [attribute, value] of Object.entries(attributes)) {
			if (ATTRIBUTES[attribute]) props[ATTRIBUTES[attribute]] = value;
			else if (attribute === 'style') props.style = styleOf(value);
		}
		const node: TNode = { tag: name, props, children: [] };
		if (VOID.has(name) || selfClosing) parent.children.push(close(node));
		else stack.push(node);
	}

	// An unclosed tag, which the sanitizer would not leave, is closed where the text ends
	while (stack.length > 1) {
		const done = stack.pop() as TNode;
		stack[stack.length - 1].children.push(close(done));
	}

	return root.children;
}
