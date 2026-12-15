import { localizePath, type TContentLocale } from '@/i18n/config';
import { settingService } from '@/server/services/setting.service';
import type { TAddress } from '../contracts';

export const pagePath = (page: { slug: string; is_home: boolean }) => (page.is_home ? '/' : `/${page.slug}`);
export const entryPath = (entry: { type: string; slug: string; is_home: boolean }) => (entry.type === 'post' ? `/posts/${entry.slug}` : pagePath(entry));
export const getDefaultLocale = async () => (await settingService.getLanguageConfig()).defaultLocale;
export const categoryPath = (slug: string) => `/posts?category=${encodeURIComponent(slug)}`;
export const collectionPath = (item: { kind: string; slug: string }) => `/${item.kind === 'album' ? 'galleries' : 'downloads'}/${item.slug}`;

/**
 * Where one content lives in each language it is shown in: the default language at the plain address,
 * the others behind their own prefix. Languages the visitor cannot switch to are left out.
 */
export async function addressesOf<T extends { locale: string }>(
	versions: T[],
	pathOf: (version: T) => string,
	config?: Awaited<ReturnType<typeof settingService.getLanguageConfig>>,
) {
	const { defaultLocale, switcherEnabled } = config ?? (await settingService.getLanguageConfig());
	const at = (version: T): TAddress => ({ locale: version.locale, path: localizePath(pathOf(version), version.locale as TContentLocale, defaultLocale) });

	return {
		at,
		shown: (version: { locale: string }) => version.locale === defaultLocale || switcherEnabled,
		alternates: versions.filter((version) => version.locale === defaultLocale || switcherEnabled).map(at),
	};
}
