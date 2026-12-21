/** The classes the settings of a column put on its box */
import { cn } from '@/libs/utils';
import type { TColumnSettings } from '@/modules/page-builder/contracts';
import { flowFor, type TFlowSource } from '@/modules/page-builder/ui/flow';
import { HIDE_ON } from './elements';
import { imageTextClass } from './image-layer';

// Spelled out because Tailwind only sees class names that appear literally in the source.
// A background always carries the text colour that reads on it
const BACKGROUNDS = { none: '', muted: 'bg-muted text-foreground', card: 'bg-card text-card-foreground', primary: 'bg-primary text-primary-foreground', dark: 'bg-foreground text-background' };
const BORDERS = { none: '', thin: 'border border-border', thick: 'border-2 border-border' };
// The leaves round two opposite corners a lot and the other two a little; an arch rounds the top; a pill rounds all
const RADII = {
	none: '',
	md: 'rounded-md',
	lg: 'rounded-lg',
	xl: 'rounded-2xl',
	'leaf-a': 'rounded-md rounded-tl-[3rem] rounded-br-[3rem]',
	'leaf-b': 'rounded-md rounded-tr-[3rem] rounded-bl-[3rem]',
	arch: 'rounded-md rounded-t-[6rem]',
	pill: 'rounded-[3rem]',
};
const SHADOWS = { none: '', sm: 'shadow-sm', md: 'shadow-md', lg: 'shadow-xl' };
const PADDINGS = { none: '', sm: 'p-3', md: 'p-6', lg: 'p-10' };
const ALIGNS = { top: '', center: 'justify-center', bottom: 'justify-end' };
const ROW_SPANS = ['', 'row-span-1', 'row-span-2', 'row-span-3', 'row-span-4', 'row-span-5', 'row-span-6'];
const HEIGHTS = { auto: '', sm: 'min-h-48', md: 'min-h-80', lg: 'min-h-[30rem]' };

/** `editing` keeps a hidden column visible, dimmed, and plays no animation. `grid` lets it take several rows, and then its height is its rows */
export function columnClasses(settings: TColumnSettings | undefined, editing: boolean, grid = false) {
	const { background = 'none', border = 'none', radius = 'none', shadow = 'none', padding = 'none', align = 'top', minHeight = 'auto', image, overlay, rows = 1, hideOn = [] } = settings ?? {};

	return cn(
		// A picture wins over the colour
		image ? ['relative isolate', imageTextClass(overlay)] : BACKGROUNDS[background],
		grid ? ROW_SPANS[rows] : HEIGHTS[minHeight],
		BORDERS[border],
		RADII[radius],
		SHADOWS[shadow],
		PADDINGS[padding],
		ALIGNS[align],
		editing ? hideOn.length > 0 && 'opacity-40' : hideOn.map((device) => HIDE_ON[device]),
	);
}

// Spelled out because Tailwind only sees class names that appear literally in the source. A screen's classes only apply on
// that screen (mobile below 2xl, tablet from 2xl up to 5xl, desktop from 5xl), so each can lay out differently
const FLOW_SCREENS = {
	mobile: {
		row: ['@max-2xl:flex-row @max-2xl:*:my-0 @max-2xl:*:max-w-full @max-2xl:*:min-w-0 @max-2xl:[&>[data-width=full]]:basis-full @max-2xl:[&>[data-width=fit]]:mx-0'],
		items: { top: '@max-2xl:items-start', center: '@max-2xl:items-center', bottom: '@max-2xl:items-end', stretch: '@max-2xl:items-stretch' },
		spacing: { none: '@max-2xl:gap-0', xs: '@max-2xl:gap-1', sm: '@max-2xl:gap-2', md: '@max-2xl:gap-4', lg: '@max-2xl:gap-8', xl: '@max-2xl:gap-12' },
		wrap: { true: '@max-2xl:flex-wrap', false: '@max-2xl:flex-nowrap' },
		justify: { left: '@max-2xl:justify-start', center: '@max-2xl:justify-center', right: '@max-2xl:justify-end', between: '@max-2xl:justify-between', around: '@max-2xl:justify-around' },
	},
	tablet: {
		row: ['@2xl:@max-5xl:flex-row @2xl:@max-5xl:*:my-0 @2xl:@max-5xl:*:max-w-full @2xl:@max-5xl:*:min-w-0 @2xl:@max-5xl:[&>[data-width=full]]:basis-full @2xl:@max-5xl:[&>[data-width=fit]]:mx-0'],
		items: { top: '@2xl:@max-5xl:items-start', center: '@2xl:@max-5xl:items-center', bottom: '@2xl:@max-5xl:items-end', stretch: '@2xl:@max-5xl:items-stretch' },
		spacing: { none: '@2xl:@max-5xl:gap-0', xs: '@2xl:@max-5xl:gap-1', sm: '@2xl:@max-5xl:gap-2', md: '@2xl:@max-5xl:gap-4', lg: '@2xl:@max-5xl:gap-8', xl: '@2xl:@max-5xl:gap-12' },
		wrap: { true: '@2xl:@max-5xl:flex-wrap', false: '@2xl:@max-5xl:flex-nowrap' },
		justify: { left: '@2xl:@max-5xl:justify-start', center: '@2xl:@max-5xl:justify-center', right: '@2xl:@max-5xl:justify-end', between: '@2xl:@max-5xl:justify-between', around: '@2xl:@max-5xl:justify-around' },
	},
	desktop: {
		row: ['@5xl:flex-row @5xl:*:my-0 @5xl:*:max-w-full @5xl:*:min-w-0 @5xl:[&>[data-width=full]]:basis-full @5xl:[&>[data-width=fit]]:mx-0'],
		items: { top: '@5xl:items-start', center: '@5xl:items-center', bottom: '@5xl:items-end', stretch: '@5xl:items-stretch' },
		spacing: { none: '@5xl:gap-0', xs: '@5xl:gap-1', sm: '@5xl:gap-2', md: '@5xl:gap-4', lg: '@5xl:gap-8', xl: '@5xl:gap-12' },
		wrap: { true: '@5xl:flex-wrap', false: '@5xl:flex-nowrap' },
		justify: { left: '@5xl:justify-start', center: '@5xl:justify-center', right: '@5xl:justify-end', between: '@5xl:justify-between', around: '@5xl:justify-around' },
	},
} as const;

/**
 * The classes of the box that holds the elements of a column or a group: one under the other, or side by side and wrapping
 * onto the next line, on each screen. In a row the box owns the space between elements, so their own space is switched off
 */
export function flowClasses(source: TFlowSource | undefined) {
	return cn(
		'flex min-w-0 flex-col',
		(['mobile', 'tablet', 'desktop'] as const).map((screen) => {
			const { flow = 'stack', spacing = 'md', justify = 'left', itemsAlign = 'center', wrap = true } = flowFor(source, screen);
			const classes = FLOW_SCREENS[screen];

			return flow === 'row' ? [classes.row, classes.wrap[`${wrap}`], classes.items[itemsAlign], classes.spacing[spacing], classes.justify[justify]] : null;
		}),
	);
}
