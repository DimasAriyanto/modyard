import { getCookie } from 'hono/cookie';
import { tryGetContext } from 'hono/context-storage';

/** Where a request says which company it works in: the header (apps) wins over the cookie (web) */
export const COMPANY_HEADER = 'x-company';
export const COMPANY_COOKIE = 'company';

/** Gives the company a user works in during a request, or null. Registered by the company module. */
type TCompanyResolver = (userId: string, isAdmin: boolean, requested: string | null) => Promise<string | null>;

let resolver: TCompanyResolver | null = null;

export const registerCompanyResolver = (next: TCompanyResolver) => {
	resolver = next;
};

/**
 * The company the current request works in, for roles that apply to one company only.
 * Null when no company module is installed or the request is outside one.
 */
export async function currentCompanyId(userId: string, isAdmin: boolean): Promise<string | null> {
	const c = tryGetContext();
	if (!resolver || !c) return null;

	return resolver(userId, isAdmin, c.req.header(COMPANY_HEADER) ?? getCookie(c, COMPANY_COOKIE) ?? null);
}
