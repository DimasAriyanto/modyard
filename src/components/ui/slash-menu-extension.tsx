'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Extension, ReactRenderer, type Editor, type Range } from '@tiptap/react';
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from '@tiptap/suggestion';
import { AlignCenter, AlignLeft, AlignRight, Heading1, Heading2, Heading3, Link as LinkIcon, List, ListOrdered, Pilcrow, Smile, SmilePlus, type LucideIcon } from 'lucide-react';
import { cn } from '@/libs/utils';

type TItem = {
	label: string;
	description: string;
	icon: LucideIcon;
	/** Words that also find it, besides its label */
	keywords: string;
	run: (editor: Editor, range: Range, actions: TSlashActions) => void;
};

/** What a command cannot do by itself: the things that open a dialog of the page builder */
export type TSlashActions = {
	/** Asks which icon to put where the "/" was typed */
	onIcon: (at: number) => void;
	/** Asks which emoji to put where the "/" was typed */
	onEmoji: (at: number) => void;
};

/** `all` for a text with formats; `plain` for a plain text, where only an icon or an emoji can be added */
export type TSlashScope = 'all' | 'plain';
type TSlashOptions = TSlashActions & { scope: TSlashScope };

// Each command first takes away the "/" and what was typed after it
const clear = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range);

const ITEMS: TItem[] = [
	{ label: 'Heading 1', description: 'Big section heading', icon: Heading1, keywords: 'h1 title', run: (editor, range) => clear(editor, range).setNode('heading', { level: 1 }).run() },
	{ label: 'Heading 2', description: 'Medium section heading', icon: Heading2, keywords: 'h2 subtitle', run: (editor, range) => clear(editor, range).setNode('heading', { level: 2 }).run() },
	{ label: 'Heading 3', description: 'Small section heading', icon: Heading3, keywords: 'h3', run: (editor, range) => clear(editor, range).setNode('heading', { level: 3 }).run() },
	{ label: 'Paragraph', description: 'Plain text', icon: Pilcrow, keywords: 'text normal body', run: (editor, range) => clear(editor, range).setParagraph().run() },
	{ label: 'Bulleted list', description: 'A list with bullets', icon: List, keywords: 'ul unordered', run: (editor, range) => clear(editor, range).toggleBulletList().run() },
	{ label: 'Numbered list', description: 'A list with numbers', icon: ListOrdered, keywords: 'ol ordered', run: (editor, range) => clear(editor, range).toggleOrderedList().run() },
	{ label: 'Icon', description: 'Put an icon in the line', icon: Smile, keywords: 'symbol picture media', run: (editor, range, { onIcon }) => { clear(editor, range).run(); onIcon(range.from); } },
	{ label: 'Emoji', description: 'Add an emoji', icon: SmilePlus, keywords: 'smiley face reaction', run: (editor, range, { onEmoji }) => { clear(editor, range).run(); onEmoji(range.from); } },
	{
		label: 'Link',
		description: 'Add a link',
		icon: LinkIcon,
		keywords: 'url address href',
		run: (editor, range) => {
			clear(editor, range).run();
			const href = window.prompt('Link address:', 'https://')?.trim();
			if (href) editor.chain().focus().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
		},
	},
	{ label: 'Align left', description: 'Move this paragraph to the left', icon: AlignLeft, keywords: 'text-align', run: (editor, range) => clear(editor, range).setTextAlign('left').run() },
	{ label: 'Align center', description: 'Center this paragraph', icon: AlignCenter, keywords: 'text-align middle', run: (editor, range) => clear(editor, range).setTextAlign('center').run() },
	{ label: 'Align right', description: 'Move this paragraph to the right', icon: AlignRight, keywords: 'text-align', run: (editor, range) => clear(editor, range).setTextAlign('right').run() },
];

/** The commands that a search finds: every word has to be in the label or among the keywords */
export const matching = (query: string, scope: TSlashScope = 'all') => {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

	return ITEMS.filter((item) => (scope === 'all' || item.label === 'Icon' || item.label === 'Emoji') && words.every((word) => `${item.label} ${item.keywords}`.toLowerCase().includes(word)));
};

type TListHandle = { onKeyDown: (event: KeyboardEvent) => boolean };
type TListProps = { items: TItem[]; command: (item: TItem) => void };

const SlashList = forwardRef<TListHandle, TListProps>(function SlashList({ items, command }, ref) {
	const [selected, setSelected] = useState(0);
	const current = useRef<HTMLButtonElement>(null);

	// A new search starts from the top
	// Written with braces: an effect may only return a function that cleans up, and these return what the call gives back
	useEffect(() => {
		setSelected(0);
	}, [items]);
	useEffect(() => {
		current.current?.scrollIntoView({ block: 'nearest' });
	}, [selected]);

	useImperativeHandle(ref, () => ({
		onKeyDown: (event) => {
			if (items.length === 0) return false;
			if (event.key === 'ArrowDown') setSelected((selected + 1) % items.length);
			else if (event.key === 'ArrowUp') setSelected((selected + items.length - 1) % items.length);
			else if (event.key === 'Enter') command(items[selected]);
			else return false;

			return true;
		},
	}));

	return (
		// A click on the menu must not take focus from the text, or the "/" would be lost before it is replaced
		<div role="listbox" aria-label="Text commands" onMouseDown={(event) => event.preventDefault()} className="bg-popover text-popover-foreground max-h-72 w-64 overflow-y-auto rounded-md border p-1 shadow-md">
			{items.length === 0 ? (
				<p className="text-muted-foreground px-2 py-3 text-center text-sm">Nothing matches.</p>
			) : (
				items.map((item, index) => (
					<button
						key={item.label}
						ref={index === selected ? current : undefined}
						type="button"
						role="option"
						aria-selected={index === selected}
						onClick={() => command(item)}
						onMouseEnter={() => setSelected(index)}
						className={cn('flex w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left', index === selected && 'bg-accent text-accent-foreground')}
					>
						<span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-md">
							<item.icon className="size-4" />
						</span>
						<span className="min-w-0">
							<span className="block text-sm font-medium">{item.label}</span>
							<span className="text-muted-foreground block truncate text-xs">{item.description}</span>
						</span>
					</button>
				))
			)}
		</div>
	);
});

/** Typing "/" in a text opens a list of commands that narrows as more is typed; Enter applies the one marked */
export const SlashMenu = Extension.create<TSlashOptions>({
	name: 'slashMenu',

	addOptions() {
		return { onIcon: () => undefined, onEmoji: () => undefined, scope: 'all' };
	},

	addProseMirrorPlugins() {
		const actions = this.options;

		return [
			Suggestion<TItem, TItem>({
				editor: this.editor,
				char: '/',
				items: ({ query }) => matching(query, actions.scope),
				command: ({ editor, range, props }) => props.run(editor, range, actions),
				render: () => {
					let list: ReactRenderer<TListHandle, TListProps> | null = null;
					let unmount: (() => void) | undefined;

					return {
						onStart: (props: SuggestionProps<TItem, TItem>) => {
							list = new ReactRenderer(SlashList, { props: { items: props.items, command: props.command }, editor: props.editor });
							// The box that is positioned is this wrapper, so its layer is what counts: a selected section on the canvas is raised above ordinary boxes
							list.element.style.zIndex = '60';
							unmount = props.mount(list.element);
						},
						onUpdate: (props: SuggestionProps<TItem, TItem>) => list?.updateProps({ items: props.items, command: props.command }),
						onKeyDown: ({ event }: SuggestionKeyDownProps) => {
							if (event.key === 'Escape') return false;

							return list?.ref?.onKeyDown(event) ?? false;
						},
						onExit: () => {
							unmount?.();
							list?.destroy();
							list = null;
						},
					};
				},
			}),
		];
	},
});
