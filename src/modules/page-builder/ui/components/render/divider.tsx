/** A shape along the top or bottom edge of a section. No hooks, so it renders on the server too */
import { cn } from '@/libs/utils';
import type { TDivider } from '@/modules/page-builder/contracts';
import { DIVIDERS, DIVIDER_DEPTH, DIVIDER_WIDTH } from '@/modules/page-builder/dividers';

// Spelled out because Tailwind only sees class names that appear literally in the source. Smaller on a phone
const HEIGHTS = { sm: 'h-4 @2xl:h-6', md: 'h-6 @2xl:h-10', lg: 'h-10 @2xl:h-12' };

/** The colours the shape is filled with: that of the section it leads into. `none` is the page itself */
export const DIVIDER_FILLS = { none: 'fill-background', muted: 'fill-muted', primary: 'fill-primary', dark: 'fill-foreground' };

export type TDividerFill = keyof typeof DIVIDER_FILLS;

/** Space that keeps the content of a section clear of its shapes, for a section whose own space is smaller than the shape */
export const DIVIDER_CLEARANCE = { top: 'pt-12', bottom: 'pb-12' };

export function SectionDivider({ edge, divider, fill }: { edge: 'top' | 'bottom'; divider: TDivider; fill: TDividerFill }) {
	return (
		<svg
			aria-hidden
			focusable="false"
			viewBox={`0 0 ${DIVIDER_WIDTH} ${DIVIDER_DEPTH}`}
			preserveAspectRatio="none"
			// One pixel over the edge, so no hairline of the section's own colour shows between the two
			className={cn('pointer-events-none absolute inset-x-0 z-0 block w-full', HEIGHTS[divider.height ?? 'md'], DIVIDER_FILLS[fill], edge === 'top' ? 'top-0 -mt-px -scale-y-100' : 'bottom-0 -mb-px', divider.flip && '-scale-x-100')}
		>
			<path d={DIVIDERS[divider.shape].path} />
		</svg>
	);
}
