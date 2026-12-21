/** The shapes along the edge of a section. Drawn by us as paths on a 1200 x 120 canvas, filled from the shape down to the bottom edge. The same drawing is used by the page and by the picker */
import type { TDivider } from '@/modules/page-builder/contracts';

export const DIVIDER_WIDTH = 1200;
export const DIVIDER_DEPTH = 120;

/** A row of the same piece, side by side across the width */
const repeat = (count: number, piece: (index: number) => string) => Array.from({ length: count }, (_, index) => piece(index)).join(' ');

export type TDividerShape = TDivider['shape'];
export type TDividerCategory = 'Waves' | 'Angles' | 'Patterns';

export const DIVIDERS: Record<TDividerShape, { name: string; category: TDividerCategory; path: string }> = {
	wave: { name: 'Wave', category: 'Waves', path: 'M0 60 C150 100 350 20 600 60 S1050 100 1200 60 V120 H0 Z' },
	'double-wave': { name: 'Double wave', category: 'Waves', path: 'M0 70 C100 30 200 30 300 70 S500 110 600 70 S800 30 900 70 S1100 110 1200 70 V120 H0 Z' },
	arch: { name: 'Arch', category: 'Waves', path: 'M0 120 Q600 0 1200 120 Z' },
	bowl: { name: 'Bowl', category: 'Waves', path: 'M0 0 Q600 120 1200 0 V120 H0 Z' },
	tilt: { name: 'Tilt', category: 'Angles', path: 'M0 120 L1200 10 V120 Z' },
	triangle: { name: 'Triangle', category: 'Angles', path: 'M0 120 L600 20 L1200 120 Z' },
	steps: { name: 'Steps', category: 'Angles', path: 'M0 120 V100 H200 V84 H400 V68 H600 V52 H800 V36 H1000 V20 H1200 V120 Z' },
	zigzag: { name: 'Zigzag', category: 'Patterns', path: `M0 120 V70 ${repeat(24, (index) => `L${index * 50 + 25} ${index % 2 === 0 ? 30 : 70} L${(index + 1) * 50} 70`)} V120 Z` },
	clouds: { name: 'Clouds', category: 'Patterns', path: `M0 120 V80 ${repeat(12, () => 'a50 50 0 0 1 100 0')} V120 Z` },
};

export const DIVIDER_CATEGORIES: TDividerCategory[] = ['Waves', 'Angles', 'Patterns'];
