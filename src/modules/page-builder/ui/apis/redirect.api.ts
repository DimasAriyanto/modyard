import { client, handleResponse } from '@/libs/api';
import type { TContentLocale } from '@/i18n/config';
import type { TRedirect, TRedirectRequest, TRedirectTarget } from '@/modules/page-builder/redirect-contracts';
import { orNull } from './page.api';

const redirects = () => client.api.v1.redirects;

// The client types path parameters only, so bodies and queries are cast
type TWithJson<T> = { param: { id: string }; json: T };

export const getRedirects = (search?: string) => handleResponse<TRedirect[]>(redirects().$get({ query: { search } } as unknown as { query: Record<string, string> }));
export const createRedirect = (json: TRedirectRequest) => handleResponse<TRedirect>(redirects().$post({ json } as { json: TRedirectRequest }));
export const updateRedirect = (id: string, json: TRedirectRequest) => handleResponse<TRedirect>(redirects()[':id'].$put({ param: { id }, json } as TWithJson<TRedirectRequest>));
export const deleteRedirect = (id: string) => handleResponse<null>(redirects()[':id'].$delete({ param: { id } }));

/** Where a missing address of the public site leads, if anywhere */
export async function getPublicRedirect(locale: TContentLocale, path: string): Promise<TRedirectTarget | null> {
	return orNull(handleResponse<TRedirectTarget | null>(redirects().public.$get({ query: { locale, path } } as unknown as { query: Record<string, string> })));
}
