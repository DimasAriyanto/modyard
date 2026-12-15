import { headers } from 'next/headers';
import { REQUEST_PATH_HEADER } from '@/i18n/config';

/** The address as the visitor asked for it, language included, without the query. `undefined` when the proxy did not see it */
export async function getRequestPath(): Promise<string | undefined> {
	return (await headers()).get(REQUEST_PATH_HEADER)?.split(/[?#]/)[0];
}
