import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { companyService } from './service';

export const ACTIVE_COMPANY_COOKIE = 'company';
export const ACTIVE_COMPANY_HEADER = 'x-company';

/** What the request asks for: the header (apps) wins over the cookie (web). Not checked yet. */
export const requestedCompanies = (c: Context) => c.req.header(ACTIVE_COMPANY_HEADER) ?? getCookie(c, ACTIVE_COMPANY_COOKIE) ?? null;

/**
 * The companies this request works in, main company first, always ones the signed-in user may use.
 * Records created by the request belong to the first; lists show all of them.
 */
export async function getActiveCompanies(c: Context) {
	const { auid } = c.get('user') as { auid: string };

	return companyService.getActiveFor(auid, { isAdmin: c.get('role') === 'admin', requested: requestedCompanies(c) });
}
