'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { Bold, Italic, Link as LinkIcon, List, ListOrdered, Underline as UnderlineIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { richTextExtensions } from '@/components/ui/rich-text-editor';
import { sanitizeHtml } from '@/libs/sanitize-html';
import { cn } from '@/libs/utils';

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
	const editor = useEditor({
		extensions: richTextExtensions('underline'),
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

	useEffect(() => {
		editor?.setEditable(active);
	}, [editor, active]);

	// Undo or a reload changes the text from outside; typing here already matches it
	useEffect(() => {
		if (editor && !editor.isFocused && html !== editor.getHTML()) editor.commands.setContent(html, { emitUpdate: false });
	}, [editor, html]);

	if (!editor) return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;

	const link = () => {
		const url = window.prompt('Link address (leave empty to remove the link):', editor.getAttributes('link').href ?? 'https://');
		if (url === null) return;
		if (url.trim()) editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
		else editor.chain().focus().extendMarkRange('link').unsetLink().run();
	};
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
	];

	return (
		<div className="relative">
			<EditorContent
				editor={editor}
				className={cn(className, active && 'cursor-text')}
				onKeyDown={(event) => {
					if (event.key === 'Escape') editor.commands.blur();
				}}
			/>
			{isEmpty(html) && <p className="pointer-events-none absolute top-0 left-0 opacity-50">Write something</p>}
			{active && (
				// Buttons keep the text selection: pressing them must not move focus out of the text
				<div className="border-border bg-background text-foreground absolute top-full left-0 z-40 mt-1 flex gap-0.5 rounded-md border p-0.5 shadow-md" onMouseDown={(event) => event.preventDefault()}>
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
				</div>
			)}
		</div>
	);
}
