/** Shapes the public header, footer, colors and default metadata with what was set up here */
import { isContentLocale, DEFAULT_CONTENT_LOCALE } from '@/i18n/config';
import type { TModuleSite } from '@/types/site';
import { getCachedPublicSite } from '@/modules/page-builder/ui/apis/public.cached';

const site: TModuleSite = async (locale) => {
	try {
		const language = isContentLocale(locale) ? locale : DEFAULT_CONTENT_LOCALE;

		return await getCachedPublicSite(language);
	} catch (error) {
		// The site stays readable with its built-in header and footer
		console.error('Could not load the website settings', error);
		return null;
	}
};

export default site;
