import type { TPageElement } from '../contracts';

/** Changes some of the content of an element, and keeps the rest. The type of the element decides which fields are allowed */
export const patchOf =
	(onChange: (element: TPageElement) => void) =>
	<T extends TPageElement>(target: T, content: Partial<T['content']>) =>
		onChange({ ...target, content: { ...target.content, ...content } } as T);
