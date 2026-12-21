import { Geist, Geist_Mono, Inter, Lora, Merriweather, Poppins } from 'next/font/google';

/**
 * Every font the public site can be set to (see `@/libs/site-fonts`). Only Geist, the default, is preloaded; the others
 * cost a visitor nothing until the theme asks for them, because a browser fetches a font file only when text uses it
 */
const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
const inter = Inter({ variable: '--font-inter', subsets: ['latin'], preload: false });
const poppins = Poppins({ variable: '--font-poppins', subsets: ['latin'], weight: ['400', '500', '600', '700'], preload: false });
const lora = Lora({ variable: '--font-lora', subsets: ['latin'], preload: false });
const merriweather = Merriweather({ variable: '--font-merriweather', subsets: ['latin'], weight: ['400', '700'], preload: false });

/**
 * For the `<html>` tag, not `<body>`: the theme names these variables in `:root`, where a variable that is
 * only set further down does not exist
 */
export const FONT_CLASSES = [geistSans, geistMono, inter, poppins, lora, merriweather].map((font) => font.variable).join(' ');
