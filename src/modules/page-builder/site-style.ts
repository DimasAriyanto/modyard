import { fontStack } from '@/libs/site-fonts';
import type { TTheme } from './site-contracts';

const BUTTON_RADIUS = { square: '0', pill: '9999px' } as const;
const SPACE_SCALE = { compact: '0.75', airy: '1.25' } as const;

/**
 * The CSS that the look of the site adds to the page: nothing at all for the defaults, so a site that was never changed
 * has exactly the styles it had. Built only from the named choices of the theme, never from text typed by a person.
 * Icon buttons keep their shape, as a pill or a square would spoil them
 */
export function lookStyles({ font, buttonShape, spacing }: Pick<TTheme, 'font' | 'buttonShape' | 'spacing'>) {
	const root = [font !== 'geist' && `--font-sans:${fontStack(font)};`, spacing !== 'normal' && `--space:${SPACE_SCALE[spacing]};`].filter(Boolean).join('');
	const button = buttonShape !== 'rounded' && `[data-slot="button"]:not([data-size^="icon"]){border-radius:${BUTTON_RADIUS[buttonShape]}}`;

	return [root && `:root{${root}}`, button].filter(Boolean).join('');
}
