export const CONTENT_LOCALES = ['id', 'en'] as const;

export type TContentLocale = (typeof CONTENT_LOCALES)[number];

export const DEFAULT_CONTENT_LOCALE: TContentLocale = 'id';

export const CONTENT_LOCALE_COOKIE = 'NEXT_LOCALE';

export function isContentLocale(value: string | undefined | null): value is TContentLocale {
	return !!value && (CONTENT_LOCALES as readonly string[]).includes(value);
}

/** Set by the proxy on a request whose address names a language, like `/en/about` */
export const CONTENT_LOCALE_HEADER = 'x-content-locale';

/** Set by the proxy: the address as the visitor asked for it, with its language and query */
export const REQUEST_PATH_HEADER = 'x-request-path';

// Addresses that never carry a language: the admin, the API, the sign-in screens and files
const UNLOCALIZED = /^\/(gundala-admin|api|auth|login|register|forgot-password|reset-password|email-verified|_next)(\/|$)/;
const FILE = /\.[a-z0-9]+$/i;

/** Splits `/en/about?a=1` into its language and `/about?a=1`. An address without a language keeps `locale: null` */
export function splitLocalePath(href: string): { locale: TContentLocale | null; path: string } {
	const [pathname] = href.split(/[?#]/);
	const [, first, ...rest] = pathname.split('/');
	if (!isContentLocale(first)) return { locale: null, path: href };

	return { locale: first, path: `/${rest.join('/')}${href.slice(pathname.length)}` };
}

/** Whether a link of the site points at a page visitors read, and so can carry a language */
export function isLocalizablePath(href: string): boolean {
	if (!href.startsWith('/') || href.startsWith('//')) return false;

	const pathname = href.split(/[?#]/)[0];

	return !UNLOCALIZED.test(pathname) && !FILE.test(pathname);
}

/**
 * The address of a page in a language: the default language has none in front, the others start
 * with theirs. Links that are not pages of the site, or that already name a language, stay as they are.
 */
export function localizePath(href: string, locale: TContentLocale, defaultLocale: TContentLocale): string {
	if (locale === defaultLocale || !isLocalizablePath(href)) return href;

	const [pathname] = href.split(/[?#]/);
	if (splitLocalePath(pathname).locale) return href;

	const rest = href.slice(pathname.length);

	return `/${locale}${pathname === '/' ? '' : pathname}${rest}`;
}
