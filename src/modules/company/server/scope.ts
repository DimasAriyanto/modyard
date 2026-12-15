import { inArray, isNull, or, type AnyColumn, type SQL } from 'drizzle-orm';
import { AuthError, ValidationError } from '@/server/errors';
import { currentCompanyIds } from '@/server/request-company';
import { companyRepository } from './repository';

/**
 * The one place that limits data to the companies a request works in. Every repository that reads
 * records of a company puts this in its `where`:
 *
 *   documents (invoices, payments...)   companyScope(Table.company_id)
 *   master data (contacts, products...) companyScope(Table.company_id, { shared: true })  // empty company_id is shared
 *
 * Work outside a request (seeds, scripts) is not limited. A user who works in no company sees nothing.
 */
export async function companyScope(column: AnyColumn, { shared = false }: { shared?: boolean } = {}): Promise<SQL | undefined> {
	const ids = await currentCompanyIds();
	if (ids === null) return undefined;

	const own = inArray(column, ids);

	return shared ? or(isNull(column), own) : own;
}

/** The company a new document of this request belongs to: the main company the user works in */
export async function companyForNewRecord(): Promise<string> {
	const ids = await currentCompanyIds();
	if (ids === null) return defaultCompanyId();
	if (!ids.length) throw AuthError.forbidden();

	return ids[0];
}

/** For work outside a request: the oldest company that has no parent */
export async function defaultCompanyId(): Promise<string> {
	const id = await companyRepository.findDefaultId();
	if (!id) throw new ValidationError('There is no company yet. Create one first.');

	return id;
}

/**
 * A document may only use master data of its own company or shared master data.
 * `ownerOf` is the master record's company_id: empty means shared.
 */
export function isUsableBy(documentCompanyId: string, ownerOf: string | null | undefined) {
	return !ownerOf || ownerOf === documentCompanyId;
}

/** Whether a record of this company may be used by the request: it is one of the companies it works in */
export async function inScope(companyId: string): Promise<boolean> {
	const ids = await currentCompanyIds();

	return ids === null || ids.includes(companyId);
}
