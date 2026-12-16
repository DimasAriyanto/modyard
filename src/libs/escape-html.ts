const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ENTITIES[char]);

/**
 * Returns a copy of `data` with every string HTML-escaped, however deeply nested. For templates
 * built by string interpolation (print windows), where React's own escaping does not apply.
 */
export function escapeStrings<T>(data: T): T {
	if (typeof data === 'string') return escapeHtml(data) as T;
	if (Array.isArray(data)) return data.map((item) => escapeStrings(item)) as T;
	if (data && typeof data === 'object') {
		return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, escapeStrings(value)])) as T;
	}
	return data;
}
