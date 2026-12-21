import { AlignCenterHorizontal, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, StretchVertical, AlignCenter, AlignEndHorizontal, AlignHorizontalJustifyCenter, AlignHorizontalSpaceAround, AlignHorizontalSpaceBetween, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignStartHorizontal, StretchHorizontal } from 'lucide-react';
import type { TChoice } from './choice-field';

/** Where content sits in a taller box: at the top, in the middle or at the bottom. Shared by a section and a column */
export const CONTENT_POSITIONS: TChoice[] = [['top', 'Top', AlignVerticalJustifyStart], ['center', 'Middle', AlignVerticalJustifyCenter], ['bottom', 'Bottom', AlignVerticalJustifyEnd]];

/** Where the content of a taller section sits; a section can also stretch its columns to its whole height. Not in a grid, which sets its own rows */
export const SECTION_POSITIONS: TChoice[] = [...CONTENT_POSITIONS, ['stretch', 'Stretch', StretchVertical]];

/** How the text of an element is aligned */
export const TEXT_ALIGNMENTS: TChoice[] = [['left', 'Left', AlignLeft], ['center', 'Center', AlignCenter], ['right', 'Right', AlignRight]];

/** Where a row sits: to the left, in the middle or to the right, or spread over the width with the space between or around its elements. Shared by a column, a group and the elements in them */
export const ROW_POSITIONS: TChoice[] = [['left', 'Left', AlignHorizontalJustifyStart], ['center', 'Center', AlignHorizontalJustifyCenter], ['right', 'Right', AlignHorizontalJustifyEnd], ['between', 'Space between', AlignHorizontalSpaceBetween], ['around', 'Space around', AlignHorizontalSpaceAround]];

/** Where the elements of a row sit when they are not equally tall, shared by a column and a group */
export const ITEM_CHOICES: TChoice[] = [
	['top', 'Top', AlignStartHorizontal],
	['center', 'Middle', AlignCenterHorizontal],
	['bottom', 'Bottom', AlignEndHorizontal],
	['stretch', 'Stretch', StretchHorizontal],
];
