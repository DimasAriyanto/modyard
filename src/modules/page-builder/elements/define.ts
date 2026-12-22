/** What every element definition is made from. Safe for the server: no React in here */
import { z } from 'zod';

export const text = (max: number) => z.string().max(max);

/**
 * The part of an element that the server needs too: its name, the shape its content must have and the content it starts with.
 * `defaults` is checked against `shape`, so a starting value that the schema would refuse does not compile
 */
export function defineContent<TShape extends z.ZodRawShape>(definition: { label: string; shape: TShape; defaults: z.output<z.ZodObject<TShape>> }) {
	return definition;
}

// Only addresses that cannot run script. `//host` is excluded so a "relative" link stays on this site
const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|#|\/(?!\/))/i;
const SAFE_SOURCE = /^(https?:\/\/|\/(?!\/))/i;

export const linkUrl = z
	.string()
	.trim()
	.max(2000)
	.refine((value) => value === '' || SAFE_LINK.test(value), 'Use a link starting with http(s)://, mailto:, tel:, / or #');

export const sourceUrl = z
	.string()
	.trim()
	.max(2000)
	.refine((value) => value === '' || SAFE_SOURCE.test(value), 'Use an address starting with http(s):// or /');

export const items = <T extends z.ZodRawShape>(shape: T, max = 50) => z.array(z.object(shape)).max(max);
