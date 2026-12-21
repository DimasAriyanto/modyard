import type { TModuleSitemap } from '@/types/site';
import { getCatalogSitemap } from '@/modules/page-builder/ui/apis/page.api';
import { getSitemapPaths } from '@/modules/page-builder/ui/apis/site.api';

/** The stored times are UTC without saying so */
const timeOf = (value: string) => new Date(`${value.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(value) ? '' : 'Z'}`);

const sitemap: TModuleSitemap = async (appUrl) => {
	const [paths, items] = await Promise.all([getSitemapPaths(), getCatalogSitemap()]);

	return [
		...paths.map((item) => ({
			// The home page is the address of the application itself
			url: item.path === '/' ? appUrl : `${appUrl}${item.path}`,
			alternates: { languages: Object.fromEntries(item.alternates.map((other) => [other.locale, other.path === '/' ? appUrl : `${appUrl}${other.path}`])) },
			lastModified: timeOf(item.updated_at),
		})),
		// An item has one page for every language
		...items.map((item) => ({ url: `${appUrl}${item.path}`, lastModified: timeOf(item.updated_at) })),
	];
};

export default sitemap;
