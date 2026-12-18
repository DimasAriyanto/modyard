/** Shows a plain text that may hold icon marks. No hooks, so it works on the server and in the editor alike */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icon';
import { ICON_MARK_SPLIT, INLINE_ICON_CLASS, iconOfMark } from '@/components/inline-icon';

export function plain(text: string): ReactNode {
	// The usual case, with nothing to draw
	if (!text.includes('[[icon:')) return text;

	return text.split(ICON_MARK_SPLIT).map((piece, index) => {
		const name = iconOfMark(piece);

		return name ? <Icon key={index} name={name as IconName} className={INLINE_ICON_CLASS} aria-hidden /> : piece;
	});
}
