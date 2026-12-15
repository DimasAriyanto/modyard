import { cache } from 'react';
import type { Metadata } from 'next';
import { CONTENT_LOCALES, localizePath } from '@/i18n/config';
import { getContentLocale } from './get-content-locale';
import { getSettings } from './setting.api';

/**
 * Gives a link of the site the address it has in the visitor's language. Server Components use it
 * for every link they write, so a page in English keeps pointing at the English pages.
 */
export const getLocalizer = cache(async () => {
	const [locale, { data: settings }] = await Promise.all([getContentLocale(), getSettings()]);

	return (href: string) => localizePath(href, locale, settings.default_content_locale);
});

export const getDefaultLocale = cache(async () => (await getSettings()).data.default_content_locale);

/**
 * The canonical address and the other languages of a page that exists in all of them, like the
 * contact page or a list. Search engines use the languages to send each visitor to the right one.
 */
export async function getPageAlternates(path: string): Promise<NonNullable<Metadata['alternates']>> {
	const [localize, { data: settings }] = await Promise.all([getLocalizer(), getSettings()]);
	const defaultLocale = settings.default_content_locale;
	const canonical = localize(path);
	if (!settings.language_switcher_enabled) return { canonical };

	const languages = Object.fromEntries(CONTENT_LOCALES.map((locale) => [locale, localizePath(path, locale, defaultLocale)]));

	return { canonical, languages: { ...languages, 'x-default': path } };
}
