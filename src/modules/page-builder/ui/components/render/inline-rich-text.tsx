'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Link as LinkIcon, List, ListOrdered, Smile, Underline as UnderlineIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { richTextExtensions } from '@/components/ui/rich-text-editor';
import { SlashMenu } from '@/components/ui/slash-menu-extension';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { cn } from '@/libs/utils';
import { IconDialog } from '@/modules/page-builder/ui/components/editor/icon-dialog';

interface InlineRichTextProps {
	html: string;
	/** Same classes as the published text, so it looks the same while being typed */
	className: string;
	/** Editable once its element is selected, so the first click selects and the next one types */
	active: boolean;
	onCommit: (html: string) => void;
}

const isEmpty = (html: string) => !html.replace(/<p[^>]*><\/p>/g, '').trim();

/** The rich text of an element on the editor canvas. Looks like the page until selected, then it can be typed in with a small toolbar */
export function InlineRichText({ html, className, active, onCommit }: InlineRichTextProps) {
	// An icon being chosen: where it goes in the text, and the one it replaces, if any
	const [picking, setPicking] = useState<{ at: number; replacing: string | null } | null>(null);

	const editor = useEditor({
		extensions: [...richTextExtensions('underline'), SlashMenu.configure({ onIcon: (at) => setPicking({ at, replacing: null }) })],
		content: html,
		immediatelyRender: false,
		editable: active,
		// The toolbar shows what the text under the cursor is
		shouldRerenderOnTransaction: true,
		editorProps: { attributes: { class: 'outline-none' } },
		onUpdate: ({ editor: current }) => onCommit(current.getHTML()),
		onFocus: ({ editor: current }) => current.view.dom.closest('[draggable]')?.setAttribute('draggable', 'false'),
		onBlur: ({ editor: current }) => current.view.dom.closest('[draggable]')?.setAttribute('draggable', 'true'),
	});

	// The slot in the bar of the selected element, where the format tools go
	const box = useRef<HTMLDivElement>(null);
	const [slot, setSlot] = useState<HTMLElement | null>(null);
	useEffect(() => {
		setSlot(active ? (box.current?.closest('[data-node]')?.querySelector<HTMLElement>('[data-format-slot]') ?? null) : null);
	}, [active]);

	useEffect(() => {
		editor?.setEditable(active);
	}, [editor, active]);

	// Undo or a reload changes the text from outside; typing here already matches it
	useEffect(() => {
		if (editor && !editor.isFocused && html !== editor.getHTML()) editor.commands.setContent(html, { emitUpdate: false });
	}, [editor, html]);

	if (!editor) return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;

	// A double click on an icon in the text changes it; the button inserts a new one at the cursor
	const editIcon = (event: React.MouseEvent) => {
		const target = (event.target as HTMLElement).closest<HTMLElement>('[data-icon]');
		if (!target || !active) return;
		setPicking({ at: editor.view.posAtDOM(target, 0), replacing: target.getAttribute('data-icon') });
	};
	const pickIcon = (name: string) => {
		if (!picking) return;
		const chain = editor.chain().focus();
		if (picking.replacing) chain.command(({ tr }) => {
				tr.setNodeMarkup(picking.at, undefined, { name });
				return true;
			}).run();
		else chain.insertContentAt(picking.at, { type: 'inlineIcon', attrs: { name } }).run();
	};
	const link = () => {
		const url = window.prompt('Link address (leave empty to remove the link):', editor.getAttributes('link').href ?? 'https://');
		if (url === null) return;
		if (url.trim()) editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
		else editor.chain().focus().extendMarkRange('link').unsetLink().run();
	};
	// Only words that are selected get the format tools; a blinking cursor leaves the bar of actions as it is
	const formatting = active && !editor.state.selection.empty;
	const block = [1, 2, 3, 4].find((level) => editor.isActive('heading', { level }));
	const setBlock = (value: string) => {
		const chain = editor.chain().focus();
		if (value === 'p') chain.setParagraph().run();
		else chain.setHeading({ level: Number(value) as 1 | 2 | 3 | 4 }).run();
	};
	const tools = [
		{ label: 'Bold', icon: Bold, on: 'bold', run: () => editor.chain().focus().toggleBold().run() },
		{ label: 'Italic', icon: Italic, on: 'italic', run: () => editor.chain().focus().toggleItalic().run() },
		{ label: 'Underline', icon: UnderlineIcon, on: 'underline', run: () => editor.chain().focus().toggleUnderline().run() },
		{ label: 'Link', icon: LinkIcon, on: 'link', run: link },
		{ label: 'Bulleted list', icon: List, on: 'bulletList', run: () => editor.chain().focus().toggleBulletList().run() },
		{ label: 'Numbered list', icon: ListOrdered, on: 'orderedList', run: () => editor.chain().focus().toggleOrderedList().run() },
		// Per paragraph, unlike the alignment in the bar of the element, which moves everything in it
		{ label: 'Align this paragraph left', icon: AlignLeft, on: { textAlign: 'left' }, run: () => editor.chain().focus().setTextAlign('left').run() },
		{ label: 'Align this paragraph center', icon: AlignCenter, on: { textAlign: 'center' }, run: () => editor.chain().focus().setTextAlign('center').run() },
		{ label: 'Align this paragraph right', icon: AlignRight, on: { textAlign: 'right' }, run: () => editor.chain().focus().setTextAlign('right').run() },
	];

	return (
		<div ref={box} className="relative">
			<EditorContent
				editor={editor}
				className={cn(className, active && 'cursor-text')}
				onDoubleClick={editIcon}
				onKeyDown={(event) => {
					if (event.key === 'Escape') editor.commands.blur();
				}}
			/>
			{/* Pressing it must not move focus out of the text, or the place of the cursor is lost */}
			{active && (
				<button
					type="button"
					aria-label="Insert an icon"
					title="Insert an icon"
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => setPicking({ at: editor.state.selection.to, replacing: null })}
					className="bg-background text-foreground hover:bg-accent absolute -top-3 right-8 z-10 flex size-6 items-center justify-center rounded-md border shadow-xs"
				>
					<Smile className="size-3.5" />
				</button>
			)}
			{picking && <IconDialog open value={picking.replacing ?? ''} onPick={pickIcon} onClose={() => setPicking(null)} />}
			{isEmpty(html) && <p className="pointer-events-none absolute top-0 left-0 opacity-50">Write something</p>}
			{/* With words selected, the format tools take the place of the actions in the bar of the element */}
			{formatting &&
				slot &&
				createPortal(
					// Pressing a button must not move focus out of the text, or the selection is lost
					<div className="flex items-center gap-0.5" onMouseDown={(event) => event.preventDefault()}>
						<Select value={block ? String(block) : 'p'} onValueChange={setBlock}>
							<SelectTrigger className="h-7 w-28 border-0 text-xs shadow-none" aria-label="Text style">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="p">Paragraph</SelectItem>
								<SelectItem value="1">Heading 1</SelectItem>
								<SelectItem value="2">Heading 2</SelectItem>
								<SelectItem value="3">Heading 3</SelectItem>
								<SelectItem value="4">Heading 4</SelectItem>
							</SelectContent>
						</Select>
						{tools.map(({ label, icon: Icon, on, run }) => (
							<Button key={label} type="button" size="sm" variant={editor.isActive(on) ? 'secondary' : 'ghost'} className="size-7 p-0" aria-label={label} title={label} onClick={run}>
								<Icon className="size-4" />
							</Button>
						))}
					</div>,
					slot,
				)}
		</div>
	);
}
