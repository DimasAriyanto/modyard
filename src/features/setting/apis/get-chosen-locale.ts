import { cookies, headers } from 'next/headers';
import { CONTENT_LOCALE_COOKIE, CONTENT_LOCALE_HEADER } from '@/i18n/config';
import type { TContentLocale } from '@/contracts';
import { getContentLocale } from './get-content-locale';

/**
 * The language the visitor picked or asked for in the address, or `undefined` before they do. For content with its
 * own address per language, where the address then says which language is meant.
 */
export async function getChosenLocale(): Promise<TContentLocale | undefined> {
	const chose = (await cookies()).has(CONTENT_LOCALE_COOKIE) || (await headers()).has(CONTENT_LOCALE_HEADER);

	return chose ? getContentLocale() : undefined;
}
