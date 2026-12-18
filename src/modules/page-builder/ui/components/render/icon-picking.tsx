'use client';

import type { MouseEvent } from 'react';
import type { Editor } from '@tiptap/react';
import { EmojiDialog } from '@/modules/page-builder/ui/components/editor/emoji-dialog';
import { IconDialog } from '@/modules/page-builder/ui/components/editor/icon-dialog';

/** An icon being chosen in a text: where it goes, and the one it replaces, if any */
export type TIconPick = { at: number; replacing: string | null } | null;

/** The icon under a double click in a text, ready to be replaced; `null` when the click was on something else */
export function iconUnder(editor: Editor, event: MouseEvent): TIconPick {
	const target = (event.target as HTMLElement).closest<HTMLElement>('[data-icon]');

	return target ? { at: editor.view.posAtDOM(target, 0), replacing: target.getAttribute('data-icon') } : null;
}

/** The dialog that puts the chosen icon into the text, or swaps it for the one that was double-clicked */
export function EditorIconDialog({ editor, picking, onClose }: { editor: Editor; picking: TIconPick; onClose: () => void }) {
	if (!picking) return null;

	const pick = (name: string) => {
		const chain = editor.chain().focus();
		if (picking.replacing) {
			chain
				.command(({ tr }) => {
					tr.setNodeMarkup(picking.at, undefined, { name });
					return true;
				})
				.run();
		} else chain.insertContentAt(picking.at, { type: 'inlineIcon', attrs: { name } }).run();
	};

	return <IconDialog open value={picking.replacing ?? ''} onPick={pick} onClose={onClose} />;
}

/** The dialog that puts the chosen emoji into the text, where the "/" was typed. `at` is `null` while none is being chosen */
export function EditorEmojiDialog({ editor, at, onClose }: { editor: Editor; at: number | null; onClose: () => void }) {
	if (at === null) return null;

	return <EmojiDialog open onPick={(emoji) => editor.chain().focus().insertContentAt(at, emoji).run()} onClose={onClose} />;
}
