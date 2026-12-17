'use client';

import type { ElementType } from 'react';
import { cn } from '@/libs/utils';

interface InlineTextProps {
	as: ElementType;
	value: string;
	/** Shown, dimmed, while there is no text */
	placeholder: string;
	/** Editable once its element is selected, so the first click selects and the next one types */
	active: boolean;
	/** One line: Enter ends the edit instead of adding a line */
	single?: boolean;
	className?: string;
	id?: string;
	onCommit: (value: string) => void;
}

/** Text of an element on the editor canvas, typed over in place. Plain text only; it is saved when the cursor leaves */
export function InlineText({ as: Tag, value, placeholder, active, single, className, id, onCommit }: InlineTextProps) {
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
			{value}
		</Tag>
	);
}
