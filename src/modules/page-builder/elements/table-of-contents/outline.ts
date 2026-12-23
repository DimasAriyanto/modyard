/** The headings a contents list shows, and the numbers in front of them. Server-safe */
import { withoutIcons } from '@/components/inline-icon';
import { flattenElements, type TPageDocument } from '@/modules/page-builder/contracts';
import { anchorId, textHeadings } from '@/modules/page-builder/ui/components/render/headings';
import { DEFAULT_FROM_LEVEL, DEFAULT_TO_LEVEL } from './content';

export type TOutlineItem = { anchor: string; level: number; label: string; number: string };

export function outlineOf(document: TPageDocument, fromLevel = DEFAULT_FROM_LEVEL, toLevel = DEFAULT_TO_LEVEL): TOutlineItem[] {
	const found = document.sections
		.flatMap((section) => section.columns.flatMap((column) => flattenElements(column.elements)))
		.flatMap((item) => {
			if (item.type === 'text') return textHeadings(item.content.html, item.id, fromLevel);

			return item.type === 'heading' && item.content.level >= fromLevel && item.content.text ? [{ anchor: anchorId(item.id), level: item.content.level, label: withoutIcons(item.content.text) }] : [];
		})
		.filter((item) => item.level <= toLevel);

	// One counter per level; a heading restarts the ones below it
	const counters = [0, 0, 0, 0, 0];

	return found.map((item) => {
		counters[item.level]++;
		counters.fill(0, item.level + 1);
		const number = counters.slice(fromLevel, item.level + 1).map((count) => count || 1).join('.');

		return { ...item, number };
	});
}
