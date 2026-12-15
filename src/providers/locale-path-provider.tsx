'use client';

import { createContext, useCallback, useContext } from 'react';
import { useLocale } from 'next-intl';
import { localizePath, type TContentLocale } from '@/i18n/config';

const DefaultLocaleContext = createContext<TContentLocale | null>(null);

/** Tells the client components of the public site which language has no prefix in its addresses */
export function LocalePathProvider({ defaultLocale, children }: { defaultLocale: TContentLocale; children: React.ReactNode }) {
	return <DefaultLocaleContext.Provider value={defaultLocale}>{children}</DefaultLocaleContext.Provider>;
}

/** The client counterpart of `getLocalizer`. Outside the public site, links stay as they are */
export function useLocalePath() {
	const locale = useLocale() as TContentLocale;
	const defaultLocale = useContext(DefaultLocaleContext);

	return useCallback((href: string) => (defaultLocale ? localizePath(href, locale, defaultLocale) : href), [locale, defaultLocale]);
}

export const useDefaultLocale = () => useContext(DefaultLocaleContext);
