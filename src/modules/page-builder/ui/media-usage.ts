import type { TMediaUsage } from '../contracts';

/** Says where in a page a file is used, in the words of the editor: the position of its section, column and element */
export function describeUsagePlace(field: string) {
	if (field === 'cover') return 'Cover';
	const place = /^sections\.(\d+)\.columns\.(\d+)(?:\.elements\.(\d+))?/.exec(field);
	if (!place) return 'In the page';
	const [, section, column, element] = place;

	return `Section ${Number(section) + 1}, column ${Number(column) + 1}${element === undefined ? '' : `, element ${Number(element) + 1}`}`;
}

/** The screen where the page or post can be changed */
export const usageEditorPath = (entry: Pick<TMediaUsage, 'id' | 'type'>) => `/gundala-admin/d/${entry.type === 'post' ? 'posts' : 'page-builder'}/${entry.id}`;
