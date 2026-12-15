import { tryGetContext } from 'hono/context-storage';

/** The signed-in user of the current request, or null outside a request (scripts, seeds) */
export function currentUserId(): string | null {
	const c = tryGetContext() as unknown as { get(key: 'user'): { auid?: string } | undefined } | undefined;

	return c?.get('user')?.auid ?? null;
}
