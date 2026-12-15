import type { TModuleSitemap } from '@/types/site';
import { getSitemapPaths } from '@/modules/page-builder/ui/apis/site.api';

const sitemap: TModuleSitemap = async (appUrl) =>
	(await getSitemapPaths()).map((item) => ({
		// The home page is the address of the application itself
		url: item.path === '/' ? appUrl : `${appUrl}${item.path}`,
		alternates: { languages: Object.fromEntries(item.alternates.map((other) => [other.locale, other.path === '/' ? appUrl : `${appUrl}${other.path}`])) },
		lastModified: new Date(`${item.updated_at.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(item.updated_at) ? '' : 'Z'}`),
	}));

export default sitemap;
