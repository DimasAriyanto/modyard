import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getLocalizer } from '@/features/setting/apis/get-localizer';
import { getCachedPublicSite } from '@/modules/page-builder/ui/apis/public.cached';
import { buildTrail, type TCrumb } from '@/modules/page-builder/ui/breadcrumb-trail';

/** The trail above a public page or post; empty when the website does not show one */
export async function getPublicTrail(page: { title: string; path: string; locale: string; is_home: boolean }): Promise<TCrumb[]> {
	try {
		const site = await getCachedPublicSite(await getContentLocale());
		if (!site.breadcrumb) return [];

		const localize = await getLocalizer();
		return buildTrail(site.header.main, { ...page, isHome: page.is_home }, localize('/'));
	} catch {
		// The page reads fine without it
		return [];
	}
}
