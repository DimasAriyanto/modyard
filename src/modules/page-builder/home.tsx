/** Fills the site's front door (`/`). Without a published home page the app opens the admin instead */
import { cache } from 'react';
import type { Metadata } from 'next';
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getDefaultLocale, getLocalizer } from '@/features/setting/apis/get-localizer';
import type { TModuleHome } from '@/types/module';
import { getCachedPublicHomePage } from '@/modules/page-builder/ui/apis/public.cached';
import type { TPublicPage } from '@/modules/page-builder/contracts';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import { localizeLinks } from '@/modules/page-builder/ui/localize-links';
import { languageLinks } from '@/modules/page-builder/ui/seo-metadata';

/** Only the keys that are set: an `undefined` one would erase what the layouts provide */
function homeMetadata({ seo, seo_description, path, alternates }: Pick<TPublicPage, 'seo' | 'seo_description' | 'path' | 'alternates'>, defaultLocale: Parameters<typeof languageLinks>[1]): Metadata {
	const description = seo?.meta_description || seo_description;

	return {
		alternates: { canonical: seo?.canonical_url || path, languages: languageLinks(alternates, defaultLocale) },
		...(seo?.meta_title && { title: { absolute: seo.meta_title } }),
		...(description && { description }),
		...(seo?.keywords && { keywords: seo.keywords }),
		...(seo && (!seo.indexable || !seo.followable) && { robots: { index: seo.indexable, follow: seo.followable } }),
	};
}

const home: TModuleHome = cache(async () => {
	const page = await getCachedPublicHomePage(await getContentLocale());
	if (!page) return null;

	return {
		// The site name stays the title of the front page unless the SEO settings give it another
		metadata: homeMetadata(page, await getDefaultLocale()),
		content: <PageRenderer document={localizeLinks(page.document, await getLocalizer())} data={page.blocks} />,
	};
});

export default home;
