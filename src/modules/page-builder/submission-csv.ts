import type { TAnswer, TFormField } from './form-contracts';

/** An export holds this many submissions at most; a longer period is narrowed down first */
export const MAX_EXPORT_ROWS = 10_000;

const BYTE_ORDER_MARK = '\uFEFF';
// A spreadsheet runs a cell that starts with one of these as a formula
const FORMULA_START = /^[=+\-@\t\r]/;
// Digits, spaces and the signs of a phone number or a figure cannot do harm and are better left as typed
const PLAIN_NUMBER = /^[+-]?[\d\s().,-]+$/;

/** One cell, quoted when it holds a comma, a quote or a line break, and made harmless as a formula */
export function csvCell(value: string): string {
	const text = FORMULA_START.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;

	return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

type TSubmissionRow = { created_at: string; page: string | null; read_at: string | null; answers: TAnswer[] };

/**
 * The submissions of one form as CSV, one column for each field of the form and then one for each answer
 * whose field was taken out of the form since, so no answer is left out.
 */
export function submissionsCsv(fields: Pick<TFormField, 'id' | 'label'>[], rows: TSubmissionRow[]): string {
	const columns = new Map(fields.map((field) => [field.id, field.label]));
	for (const row of rows) for (const answer of row.answers) if (!columns.has(answer.id)) columns.set(answer.id, answer.label);

	const lines = [
		['Sent', 'Page', 'Status', ...columns.values()],
		...rows.map((row) => {
			const values = new Map(row.answers.map((answer) => [answer.id, answer.value]));

			return [row.created_at.slice(0, 19).replace('T', ' '), row.page ?? '', row.read_at ? 'Read' : 'Unread', ...[...columns.keys()].map((id) => values.get(id) ?? '')];
		}),
	];

	return BYTE_ORDER_MARK + lines.map((line) => line.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
