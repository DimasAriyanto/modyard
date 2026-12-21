/** The classes the settings of a column put on its box */
import { cn } from '@/libs/utils';
import type { TColumnSettings } from '@/modules/page-builder/contracts';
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
const FLOW_SPACINGS = { sm: 'gap-2', md: 'gap-4', lg: 'gap-8' };
const FLOW_JUSTIFIES = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };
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

/** Spelled out because Tailwind only sees class names that appear literally in the source */
const FLOW_ALIGNS = { top: 'items-start', center: 'items-center', bottom: 'items-end', stretch: 'items-stretch' };

/** The classes of the box that holds the elements of a column: one under the other, or side by side and wrapping onto the next line */
export function flowClasses(settings: Pick<TColumnSettings, 'flow' | 'spacing' | 'justify' | 'itemsAlign'> | undefined) {
	const { flow = 'stack', spacing = 'md', justify = 'left', itemsAlign = 'center' } = settings ?? {};

	return flow === 'row' ? cn('flex min-w-0 flex-row flex-wrap', FLOW_ALIGNS[itemsAlign], FLOW_SPACINGS[spacing], FLOW_JUSTIFIES[justify]) : 'flex min-w-0 flex-col';
}
