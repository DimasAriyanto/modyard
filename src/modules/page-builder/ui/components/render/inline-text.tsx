'use client';

import { useEffect, useState, type ElementType } from 'react';
import { EditorContent, Extension, useEditor, type Editor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { SuggestionPluginKey } from '@tiptap/suggestion';
import { InlineIcon } from '@/components/ui/inline-icon-extension';
import { SlashMenu } from '@/components/ui/slash-menu-extension';
import { ICON_MARK_SPLIT, iconMark, iconOfMark } from '@/components/inline-icon';
import { cn } from '@/libs/utils';
import { EditorEmojiDialog, EditorIconDialog, iconUnder, type TIconPick } from './icon-picking';
import { plain } from './plain-text';

interface InlineTextProps {
	as: ElementType;
	value: string;
	/** Shown, dimmed, while there is no text */
	placeholder: string;
	/** Editable once its element is selected, so the first click selects and the next one types */
	active: boolean;
	/** One line: Enter ends the edit instead of adding a line */
	single?: boolean;
	/** Whether "/" offers icons and emojis. Icons are kept inside the text. Off for text that is shown exactly as typed */
	icons?: boolean;
	className?: string;
	id?: string;
	onCommit: (value: string) => void;
	/** Moves the cursor to the end of this text when the number changes, such as for an item that was just added */
	autoFocus?: number;
	/** Enter adds the next item of a list instead of ending the edit */
	onEnter?: () => void;
	/** Backspace in an empty text takes its list item out */
	onBackspaceEmpty?: () => void;
}

/** A text with icon marks as the editor holds it: one paragraph, line breaks and icon nodes */
function toDoc(value: string): JSONContent {
	const content: JSONContent[] = [];
	value.split('\n').forEach((line, index) => {
		if (index > 0) content.push({ type: 'hardBreak' });
		for (const piece of line.split(ICON_MARK_SPLIT)) {
			const icon = iconOfMark(piece);
			if (icon) content.push({ type: 'inlineIcon', attrs: { name: icon } });
			else if (piece) content.push({ type: 'text', text: piece });
		}
	});

	return { type: 'doc', content: [content.length ? { type: 'paragraph', content } : { type: 'paragraph' }] };
}

/** The text with icon marks that the editor holds */
function toText(editor: Editor, single?: boolean) {
	const lines: string[] = [];
	editor.state.doc.forEach((paragraph) => {
		let line = '';
		paragraph.forEach((node) => {
			if (node.type.name === 'hardBreak') line += '\n';
			else if (node.type.name === 'inlineIcon') line += iconMark(node.attrs.name as string);
			else line += node.text ?? '';
		});
		lines.push(line);
	});
	const text = lines.join('\n').replace(/\n+$/, '');

	return single ? text.replace(/\s*\n\s*/g, ' ') : text;
}

/** Enter and Escape leave the text, or add a line in one that has several. Does nothing while the "/" menu is open, which uses those keys itself */
const PlainKeys = Extension.create<{ single?: boolean }>({
	name: 'plainKeys',
	priority: 1000,

	addKeyboardShortcuts() {
		const menuOpen = () => !!SuggestionPluginKey.getState(this.editor.state)?.active;

		return {
			Enter: () => {
				if (menuOpen()) return false;
				if (this.options.single) return this.editor.commands.blur();

				return this.editor.commands.setHardBreak();
			},
			'Mod-Enter': () => this.editor.commands.blur(),
			Escape: () => (menuOpen() ? false : this.editor.commands.blur()),
		};
	},
});

// Only a paragraph of words, line breaks and icons: no format of its own
const EXTENSIONS_OFF = {
	heading: false,
	blockquote: false,
	bulletList: false,
	orderedList: false,
	listItem: false,
	listKeymap: false,
	codeBlock: false,
	code: false,
	horizontalRule: false,
	bold: false,
	italic: false,
	strike: false,
	underline: false,
	link: false,
} as const;

type TEditorProps = Pick<InlineTextProps, 'as' | 'value' | 'placeholder' | 'single' | 'className' | 'id' | 'onCommit' | 'autoFocus' | 'onEnter' | 'onBackspaceEmpty'>;

/** A text typed in place, with a "/" menu that adds icons and emojis. Held in a small editor that only exists while the element is selected */
function IconText({ as, value, placeholder, single, className, id, onCommit, autoFocus, onEnter, onBackspaceEmpty }: TEditorProps) {
	const [picking, setPicking] = useState<TIconPick>(null);
	const [emojiAt, setEmojiAt] = useState<number | null>(null);
	const editor = useEditor({
		extensions: [StarterKit.configure(EXTENSIONS_OFF), InlineIcon, PlainKeys.configure({ single }), SlashMenu.configure({ scope: 'plain', onIcon: (at) => setPicking({ at, replacing: null }), onEmoji: setEmojiAt })],
		content: toDoc(value),
		immediatelyRender: false,
		shouldRerenderOnTransaction: true,
		editorProps: {
			attributes: { class: 'outline-none' },
			// Before the keymaps, and read again on every render, so a list item always acts on its current place in the list
			handleKeyDown: (view, event) => {
				if (SuggestionPluginKey.getState(view.state)?.active) return false;
				if (event.key === 'Enter' && onEnter && !event.metaKey && !event.ctrlKey) {
					event.preventDefault();
					onEnter();

					return true;
				}
				if (event.key === 'Backspace' && onBackspaceEmpty && view.state.doc.textContent === '' && view.state.doc.content.size <= 2) {
					event.preventDefault();
					onBackspaceEmpty();

					return true;
				}

				return false;
			},
		},
		onUpdate: ({ editor: current }) => onCommit(toText(current, single)),
		// A draggable parent would turn selecting text into a drag
		onFocus: ({ editor: current }) => current.view.dom.closest('[draggable]')?.setAttribute('draggable', 'false'),
		onBlur: ({ editor: current }) => {
			current.view.dom.closest('[draggable]')?.setAttribute('draggable', 'true');
			// Items above it may have been added or removed while it had the cursor, so it now stands for another item. Show what that item says
			if (value !== toText(current, single)) current.commands.setContent(toDoc(value), { emitUpdate: false });
		},
	});

	// Undo or a reload changes the text from outside; typing here already matches it
	useEffect(() => {
		if (editor && !editor.isFocused && value !== toText(editor, single)) editor.commands.setContent(toDoc(value), { emitUpdate: false });
	}, [editor, value, single]);

	useEffect(() => {
		if (!editor || !autoFocus) return;
		// The editor that has the cursor now may be the one asked for, now standing for another item: put that item's text in before going to its end
		if (value !== toText(editor, single)) editor.commands.setContent(toDoc(value), { emitUpdate: false });
		editor.commands.focus('end');
		// Only when asked again: typing changes the text but must not pull the cursor back
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [editor, autoFocus]);

	// A paragraph cannot hold the box of the editor, so it is a div while it is typed in
	const Tag = as === 'p' ? 'div' : as;
	// The icons are drawn in portals beside the box of the editor, so a double click on one only reaches what holds both
	const wrap = (children: React.ReactNode) => (
		<Tag id={id} className={cn(className, 'relative cursor-text')} onDoubleClick={(event: React.MouseEvent) => editor && setPicking(iconUnder(editor, event) ?? picking)}>
			{children}
		</Tag>
	);
	if (!editor) return wrap(plain(value));

	return wrap(
		<>
			<EditorContent editor={editor} />
			{editor.isEmpty && <span aria-hidden className="pointer-events-none absolute top-0 left-0 opacity-50">{placeholder}</span>}
			<EditorIconDialog editor={editor} picking={picking} onClose={() => setPicking(null)} />
			<EditorEmojiDialog editor={editor} at={emojiAt} onClose={() => setEmojiAt(null)} />
		</>,
	);
}

/** Text of an element on the editor canvas, typed over in place. It is saved as it changes. Icons are kept in the words as marks */
export function InlineText({ as: Tag, value, placeholder, active, single, icons = true, className, id, onCommit, autoFocus, onEnter, onBackspaceEmpty }: InlineTextProps) {
	if (active && icons) return <IconText as={Tag} value={value} placeholder={placeholder} single={single} className={className} id={id} onCommit={onCommit} autoFocus={autoFocus} onEnter={onEnter} onBackspaceEmpty={onBackspaceEmpty} />;

	return (
		<Tag
			id={id}
			data-placeholder={placeholder}
			contentEditable={active ? 'plaintext-only' : undefined}
			suppressContentEditableWarning
			spellCheck={active}
			className={cn(className, 'empty:before:opacity-50 empty:before:content-[attr(data-placeholder)]', active && 'cursor-text outline-none')}
			onFocus={(event: React.FocusEvent<HTMLElement>) => {
				// A draggable parent would turn selecting text into a drag
				event.currentTarget.closest<HTMLElement>('[draggable]')?.setAttribute('draggable', 'false');
			}}
			onBlur={(event: React.FocusEvent<HTMLElement>) => {
				event.currentTarget.closest<HTMLElement>('[draggable]')?.setAttribute('draggable', 'true');
				const next = event.currentTarget.innerText.replace(/\n+$/, '');
				if (next !== value) onCommit(single ? next.replace(/\s*\n\s*/g, ' ') : next);
			}}
			onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
				if (event.key === 'Escape') {
					event.currentTarget.innerText = value;
					event.currentTarget.blur();
				} else if (event.key === 'Enter' && (single || event.metaKey || event.ctrlKey)) {
					event.preventDefault();
					event.currentTarget.blur();
				}
			}}
		>
			{icons ? plain(value) : value}
		</Tag>
	);
}
