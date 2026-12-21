import type { MetadataRoute } from 'next';
import { getCachedSettings } from '@/features/setting/apis/setting.cached';
import { CONTENT_LOCALES, localizePath } from '@/i18n/config';
import { MODULE_SITEMAPS } from '@/modules/_generated/sitemap';

// Fetches from the app's own API, which isn't reachable during `next build` —
// force this to render at request time instead of being prerendered at build time.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

	const moduleEntries = (await Promise.all(MODULE_SITEMAPS.map((entries) => entries(appUrl)))).flat();

	// A language that cannot be switched to has no pages of its own
	const { data: settings } = await getCachedSettings();
	const defaultLocale = settings.default_content_locale;
	const shown = settings.language_switcher_enabled ? CONTENT_LOCALES : [defaultLocale];
	const addressOf = (path: string, locale: (typeof CONTENT_LOCALES)[number]) => `${appUrl}${localizePath(path, locale, defaultLocale)}`.replace(/\/$/, '');
	const inEveryLanguage = (path: string, priority: number): MetadataRoute.Sitemap =>
		shown.map((locale) => ({
			url: addressOf(path, locale),
			lastModified: new Date(),
			changeFrequency: 'monthly',
			priority,
			alternates: { languages: Object.fromEntries(shown.map((other) => [other, addressOf(path, other)])) },
		}));

	const entries: MetadataRoute.Sitemap = [...inEveryLanguage('/', 1), ...inEveryLanguage('/contact', 0.6), ...moduleEntries];

	// A module may list an address the core lists too
	return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}
