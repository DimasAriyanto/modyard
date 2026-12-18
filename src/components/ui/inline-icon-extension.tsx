'use client';

import { mergeAttributes, Node, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { Icon, type IconName } from '@/components/icon';
import { INLINE_ICON_CLASS } from '@/components/inline-icon';
import { cn } from '@/libs/utils';

function InlineIconView({ node, selected }: NodeViewProps) {
	return (
		<NodeViewWrapper as="span" data-icon={node.attrs.name} className={cn('inline-block cursor-pointer rounded-sm', selected && 'outline-primary outline-2')}>
			<Icon name={node.attrs.name as IconName} className={INLINE_ICON_CLASS} aria-hidden />
		</NodeViewWrapper>
	);
}

/** A Lucide icon in the middle of a line of text. Saved as an empty span that names it, which the page draws as the icon */
export const InlineIcon = Node.create({
	name: 'inlineIcon',
	group: 'inline',
	inline: true,
	atom: true,
	selectable: true,

	addAttributes() {
		return {
			name: {
				default: 'Star',
				parseHTML: (element) => element.getAttribute('data-icon'),
				renderHTML: (attributes) => ({ 'data-icon': attributes.name }),
			},
		};
	},

	parseHTML() {
		return [{ tag: 'span[data-icon]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['span', mergeAttributes(HTMLAttributes)];
	},

	addNodeView() {
		return ReactNodeViewRenderer(InlineIconView);
	},
});
