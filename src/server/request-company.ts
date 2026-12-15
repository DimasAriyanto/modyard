import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { tryGetContext } from 'hono/context-storage';

/** Where a request says which company it works in: the header (apps) wins over the cookie (web) */
export const COMPANY_HEADER = 'x-company';
export const COMPANY_COOKIE = 'company';

/**
 * Gives the companies a user works in during a request, main company first. Registered by the company
 * module. An empty list means the user may not work in any company.
 */
type TCompanyResolver = (userId: string, isAdmin: boolean, requested: string | null) => Promise<string[]>;

let resolver: TCompanyResolver | null = null;
// One answer per request, so a list that checks the company in several places asks once
const answers = new WeakMap<Context, Promise<string[] | null>>();

export const registerCompanyResolver = (next: TCompanyResolver) => {
	resolver = next;
};

async function resolveFor(c: Context, userId: string, isAdmin: boolean): Promise<string[] | null> {
	if (!resolver) return null;

	return resolver(userId, isAdmin, c.req.header(COMPANY_HEADER) ?? getCookie(c, COMPANY_COOKIE) ?? null);
}

/**
 * The companies the current request works in, main company first. `null` when the work is not part of a
 * request (seeds, scripts) or no company module is installed: then nothing limits it to a company.
 */
export async function currentCompanyIds(userId?: string, isAdmin = false): Promise<string[] | null> {
	const c = tryGetContext();
	if (!resolver || !c) return null;

	// Asked for a given user, as the permission check and login do: not the request's own, so not cached
	if (userId) return resolveFor(c, userId, isAdmin);

	// The auth middleware stores the signed-in user and role on the context
	const signedIn = c as unknown as { get(key: 'user'): { auid?: string } | undefined; get(key: 'role'): string | undefined };
	const auid = signedIn.get('user')?.auid;
	if (!auid) return null;

	let answer = answers.get(c);
	if (!answer) {
		answer = resolveFor(c, auid, signedIn.get('role') === 'admin');
		answers.set(c, answer);
	}

	return answer;
}

/** The company new records of this request belong to, or null outside a company (see `currentCompanyIds`) */
export async function currentCompanyId(userId?: string, isAdmin?: boolean): Promise<string | null> {
	return (await currentCompanyIds(userId, isAdmin))?.[0] ?? null;
}
