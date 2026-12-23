/** Fills the 404 page of the site with the system page, once someone published it. Until then the core keeps its own */
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getLocalizer } from '@/features/setting/apis/get-localizer';
import type { TModuleNotFound } from '@/types/module';
import { getCachedPublicSystemPage } from '@/modules/page-builder/ui/apis/public.cached';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import { localizeLinks } from '@/modules/page-builder/ui/localize-links';

const notFound: TModuleNotFound = async () => {
	try {
		const page = await getCachedPublicSystemPage('not-found', await getContentLocale());
		if (!page) return null;

		return <PageRenderer document={localizeLinks(page.document, await getLocalizer())} data={page.blocks} />;
	} catch (error) {
		// A 404 must never turn into a 500: show the built-in page instead
		console.error('Could not load the 404 page', error);
		return null;
	}
};

export default notFound;
