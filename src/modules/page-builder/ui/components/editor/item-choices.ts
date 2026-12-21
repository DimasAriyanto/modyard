import { AlignCenterHorizontal, AlignEndHorizontal, AlignStartHorizontal, StretchHorizontal } from 'lucide-react';
import type { TChoice } from './choice-field';

/** Where the elements of a row sit when they are not equally tall, shared by a column and a group */
export const ITEM_CHOICES: TChoice[] = [
	['top', 'Top', AlignStartHorizontal],
	['center', 'Middle', AlignCenterHorizontal],
	['bottom', 'Bottom', AlignEndHorizontal],
	['stretch', 'Stretch', StretchHorizontal],
];
