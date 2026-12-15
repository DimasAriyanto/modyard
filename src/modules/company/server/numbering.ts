import { sql } from 'drizzle-orm';
import { NotFoundError, ValidationError } from '@/server/errors';
import type { TTransaction } from '@/server/events';
import { formatProblem, MAX_NUMBER_LENGTH, periodOf, renderNumber } from '../numbering';
import { companyRepository } from './repository';
import { DocumentSequencesTable } from './schema';
import { chainOf } from './service';

/**
 * The next number of a kind of document for a company. Call it inside the transaction that saves the
 * document: the sequence row is locked until it ends, so numbers stay unique and gapless under concurrency.
 * The format is the company's own, else its parent's, else `fallback`.
 */
export async function nextDocumentNumber(
	tx: TTransaction,
	{ companyId, type, date, fallback }: { companyId: string; type: string; date: string; fallback: string },
) {
	const every = await companyRepository.findEvery();
	const byId = new Map(every.map((company) => [company.id, company]));
	const company = byId.get(companyId);
	if (!company) throw new NotFoundError('Company');

	const format = chainOf(company, byId).find((item) => item.number_formats?.[type])?.number_formats?.[type] ?? fallback;
	const problem = formatProblem(format);
	if (problem) throw new ValidationError(`The ${type} number format of ${company.code} is invalid: ${problem}`);

	const [sequence] = await tx
		.insert(DocumentSequencesTable)
		.values({ company_id: companyId, doc_type: type, period: periodOf(format, date), last_number: 1 })
		.onConflictDoUpdate({
			target: [DocumentSequencesTable.company_id, DocumentSequencesTable.doc_type, DocumentSequencesTable.period],
			set: { last_number: sql`${DocumentSequencesTable.last_number} + 1` },
		})
		.returning();

	const number = renderNumber(format, { code: company.code, date, counter: sequence.last_number });
	if (number.length > MAX_NUMBER_LENGTH) throw new ValidationError(`The ${type} number format of ${company.code} makes numbers longer than ${MAX_NUMBER_LENGTH} characters`);

	return number;
}
