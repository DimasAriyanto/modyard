/** The classes the settings of a section put on its band */
import { cn } from '@/libs/utils';
import type { TPageSection } from '@/modules/page-builder/contracts';
import { HIDE_ON } from './elements';

type TSettings = TPageSection['settings'];

// Spelled out because Tailwind only sees class names that appear literally in the source.
// A background always carries the text colour that reads on it
const BACKGROUNDS = { none: '', muted: 'bg-muted text-foreground', primary: 'bg-primary text-primary-foreground', dark: 'bg-foreground text-background' };
const PADDINGS = { none: 'py-0', sm: 'py-6', md: 'py-12', lg: 'py-20' };
const HEIGHTS = { auto: '', md: 'min-h-[24rem]', lg: 'min-h-[36rem]', screen: 'min-h-screen' };
const ALIGNS = { top: '', center: 'justify-center', bottom: 'justify-end' };
const BORDER_TOP = { none: '', thin: 'border-t border-border', thick: 'border-t-2 border-border' };
const BORDER_BOTTOM = { none: '', thin: 'border-b border-border', thick: 'border-b-2 border-border' };
/** Darkens a picture so the text on it can be read */
export const OVERLAYS = { none: '', light: 'bg-black/25', medium: 'bg-black/50', strong: 'bg-black/70' };

/** `editing` keeps a hidden section visible, dimmed */
export function sectionClasses(settings: TSettings, editing: boolean) {
	const { background, padding, minHeight = 'auto', align = 'top', borderTop = 'none', borderBottom = 'none', image, hideOn = [] } = settings;

	return cn(
		BACKGROUNDS[background],
		PADDINGS[padding],
		HEIGHTS[minHeight],
		// A flex column only where the content has room to move, so a plain section lays out as before
		minHeight !== 'auto' && 'flex flex-col',
		minHeight !== 'auto' && ALIGNS[align],
		BORDER_TOP[borderTop],
		BORDER_BOTTOM[borderBottom],
		// A picture comes with light text, whatever the colour behind it
		image && 'relative isolate text-white',
		editing ? hideOn.length > 0 && 'opacity-40' : hideOn.map((device) => HIDE_ON[device]),
	);
}
