import type { Metadata } from 'next';
import type { TContentLocale } from '@/i18n/config';
import type { TAddress } from '@/modules/page-builder/contracts';
import type { TSeoFields } from '@/modules/page-builder/site-contracts';

type TContent = { title: string; seo_description: string | null; seo: TSeoFields | null; path: string; alternates: TAddress[] };

/** The addresses of a content in each of its languages, for search engines. `undefined` when it has only one */
export function languageLinks(alternates: TAddress[], defaultLocale: TContentLocale): NonNullable<Metadata['alternates']>['languages'] {
	if (alternates.length < 2) return undefined;

	const fallback = alternates.find((item) => item.locale === defaultLocale);

	return { ...Object.fromEntries(alternates.map((item) => [item.locale, item.path])), ...(fallback && { 'x-default': fallback.path }) };
}

/** The metadata of a page or post: its SEO settings where filled, its own words otherwise */
export function toMetadata({ title, seo_description, seo, path, alternates }: TContent, defaultLocale: TContentLocale, image?: string | null): Metadata {
	const shownTitle = seo?.meta_title || title;
	const description = seo?.meta_description || seo_description || undefined;
	const images = image ? [image] : undefined;

	return {
		title: shownTitle,
		description,
		keywords: seo?.keywords || undefined,
		alternates: { canonical: seo?.canonical_url || path, languages: languageLinks(alternates, defaultLocale) },
		robots: seo && (!seo.indexable || !seo.followable) ? { index: seo.indexable, follow: seo.followable } : undefined,
		openGraph: { type: 'article', url: path, title: seo?.og_title || shownTitle, description: seo?.og_description || description, images },
		twitter: {
			card: image ? 'summary_large_image' : 'summary',
			title: seo?.twitter_title || shownTitle,
			description: seo?.twitter_description || description,
			images,
		},
	};
}
