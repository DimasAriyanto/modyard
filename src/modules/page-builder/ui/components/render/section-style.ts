/** The classes the settings of a section put on its band */
import { cn } from '@/libs/utils';
import type { TPageSection } from '@/modules/page-builder/contracts';
import { HIDE_ON } from './elements';
import { DIVIDER_CLEARANCE } from './divider';
import { imageTextClass } from './image-layer';

type TSettings = TPageSection['settings'];

// Spelled out because Tailwind only sees class names that appear literally in the source.
// A background always carries the text colour that reads on it
const BACKGROUNDS = { none: '', muted: 'bg-muted text-foreground', primary: 'bg-primary text-primary-foreground', dark: 'bg-foreground text-background' };
// The space of the site (see `lookStyles`) scales them; without one they are what they were
const PADDINGS = { none: 'py-0', sm: 'py-[calc(1.5rem*var(--space,1))]', md: 'py-[calc(3rem*var(--space,1))]', lg: 'py-[calc(5rem*var(--space,1))]' };
const HEIGHTS = { auto: '', md: 'min-h-[24rem]', lg: 'min-h-[36rem]', screen: 'min-h-screen' };
const ALIGNS = { top: '', center: 'justify-center', bottom: 'justify-end', stretch: '' };
const BORDER_TOP = { none: '', thin: 'border-t border-border', thick: 'border-t-2 border-border' };
const BORDER_BOTTOM = { none: '', thin: 'border-b border-border', thick: 'border-b-2 border-border' };

const GRID_ROWS = { sm: 'auto-rows-[minmax(8rem,auto)]', md: 'auto-rows-[minmax(12rem,auto)]', lg: 'auto-rows-[minmax(16rem,auto)]' };
const GRID_GAPS = { none: 'gap-0', sm: 'gap-2', md: 'gap-6', lg: 'gap-10' };

/** The row the columns sit in. A grid also fixes how tall a row is, and fills gaps with later columns so tiles pack close */
export function rowClasses(settings: TSettings) {
	if (settings.layout !== 'grid') return 'grid w-full grid-cols-12 gap-6';

	return cn('grid w-full grid-flow-dense grid-cols-12', GRID_ROWS[settings.rowHeight ?? 'md'], GRID_GAPS[settings.gap ?? 'md']);
}

/** Whether the row of columns grows to the height of the section: only where the section is taller than its content, and not in a grid, which sets its own rows */
export const stretches = (settings: TSettings) => settings.align === 'stretch' && (settings.minHeight ?? 'auto') !== 'auto' && settings.layout !== 'grid';

/** `editing` keeps a hidden section visible, dimmed */
export function sectionClasses(settings: TSettings, editing: boolean) {
	const { background, padding, minHeight = 'auto', align = 'top', borderTop = 'none', borderBottom = 'none', image, overlay, hideOn = [], dividerTop, dividerBottom } = settings;
	// A shape sits in the section's own space, so a section with little of it makes room
	const thin = padding === 'none' || padding === 'sm';

	return cn(
		BACKGROUNDS[background],
		PADDINGS[padding],
		HEIGHTS[minHeight],
		// A flex column only where the content has room to move, so a plain section lays out as before
		minHeight !== 'auto' && 'flex flex-col',
		minHeight !== 'auto' && ALIGNS[align],
		BORDER_TOP[borderTop],
		BORDER_BOTTOM[borderBottom],
		// A picture comes with the text colour that reads on its wash, whatever the colour behind it
		image && ['relative isolate', imageTextClass(overlay)],
		(dividerTop || dividerBottom) && 'relative',
		thin && dividerTop && DIVIDER_CLEARANCE.top,
		thin && dividerBottom && DIVIDER_CLEARANCE.bottom,
		editing ? hideOn.length > 0 && 'opacity-40' : hideOn.map((device) => HIDE_ON[device]),
	);
}
