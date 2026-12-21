import { AlignCenterHorizontal, AlignEndHorizontal, AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignStartHorizontal, StretchHorizontal } from 'lucide-react';
import type { TChoice } from './choice-field';

/** Where a row sits: to the left, in the middle or to the right. Shared by a column, a group and the elements in them */
export const ROW_POSITIONS: TChoice[] = [['left', 'Left', AlignHorizontalJustifyStart], ['center', 'Center', AlignHorizontalJustifyCenter], ['right', 'Right', AlignHorizontalJustifyEnd]];

/** Where the elements of a row sit when they are not equally tall, shared by a column and a group */
export const ITEM_CHOICES: TChoice[] = [
	['top', 'Top', AlignStartHorizontal],
	['center', 'Middle', AlignCenterHorizontal],
	['bottom', 'Bottom', AlignEndHorizontal],
	['stretch', 'Stretch', StretchHorizontal],
];
