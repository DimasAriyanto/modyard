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
