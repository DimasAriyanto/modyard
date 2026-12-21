/**
 * The fonts the public site can be set to. Each is packaged with the app (see `src/app/fonts.ts`), so a visitor
 * never asks another service for one, and the list stays short on purpose. Names only: safe to import anywhere
 */
export const SITE_FONTS = {
	geist: { label: 'Geist', kind: 'sans', variable: '--font-geist-sans' },
	inter: { label: 'Inter', kind: 'sans', variable: '--font-inter' },
	poppins: { label: 'Poppins', kind: 'sans', variable: '--font-poppins' },
	lora: { label: 'Lora', kind: 'serif', variable: '--font-lora' },
	merriweather: { label: 'Merriweather', kind: 'serif', variable: '--font-merriweather' },
} as const;

export type TSiteFont = keyof typeof SITE_FONTS;
export const SITE_FONT_KEYS = Object.keys(SITE_FONTS) as [TSiteFont, ...TSiteFont[]];
export const DEFAULT_SITE_FONT: TSiteFont = 'geist';

/** The `font-family` of a choice: the font, then what the device has until it arrives */
export const fontStack = (font: TSiteFont) =>
	`var(${SITE_FONTS[font].variable}), ${SITE_FONTS[font].kind === 'serif' ? 'ui-serif, Georgia, serif' : 'ui-sans-serif, system-ui, sans-serif'}`;
