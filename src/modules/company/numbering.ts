// Document numbers: how a format becomes a number. Pure, so the server and the forms share it.

/** Documents that get numbers per company, with the format used until a company sets its own */
export const NUMBERED_DOCUMENTS = [
	{ type: 'invoice', label: 'Invoice', defaultFormat: 'INV-{YYYY}-{0000}' },
	{ type: 'payment', label: 'Payment receipt', defaultFormat: 'RCP-{YYYY}-{0000}' },
] as const;

export type TNumberedDocument = (typeof NUMBERED_DOCUMENTS)[number]['type'];

/** The longest number the documents' `number` columns can hold */
export const MAX_NUMBER_LENGTH = 30;

const COUNTER = /\{(0+)\}/;

/**
 * Tokens: {KODE} the company code, {YYYY} or {YY} the year, {MM} the month, and one counter
 * such as {0000}, whose zeros are the digits it is padded to.
 */
export function formatProblem(format: string): string | null {
	if (!COUNTER.test(format)) return 'Add a counter such as {0000}';
	if ((format.match(/\{0+\}/g) ?? []).length > 1) return 'Use one counter only';

	const unknown = format.match(/\{[^}]*\}/g)?.find((token) => !/^\{(KODE|YYYY|YY|MM|0+)\}$/.test(token));
	if (unknown) return `Unknown ${unknown}. Use {KODE}, {YYYY}, {YY}, {MM} and one counter such as {0000}`;

	return null;
}

/**
 * The counter starts again each period: every month when the format has the month,
 * every year when it has the year, never otherwise.
 */
export function periodOf(format: string, date: string): string {
	if (format.includes('{MM}')) return date.slice(0, 7);
	if (format.includes('{YYYY}') || format.includes('{YY}')) return date.slice(0, 4);

	return 'all';
}

export function renderNumber(format: string, { code, date, counter }: { code: string; date: string; counter: number }): string {
	return format
		.replaceAll('{KODE}', code)
		.replaceAll('{YYYY}', date.slice(0, 4))
		.replaceAll('{YY}', date.slice(2, 4))
		.replaceAll('{MM}', date.slice(5, 7))
		.replace(COUNTER, (_, zeros: string) => String(counter).padStart(zeros.length, '0'));
}
