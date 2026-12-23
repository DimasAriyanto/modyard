import type { TSiteLink } from '@/types/site';

export type TCrumb = { title: string; href: string | null };

const HOME_LABELS: Record<string, string> = { en: 'Home', id: 'Beranda' };

export const homeLabel = (locale: string) => HOME_LABELS[locale] ?? HOME_LABELS.en;

/** The headings and links leading to the address in the menu, outermost first; `null` when the menu does not hold it */
function route(links: TSiteLink[], path: string): TSiteLink[] | null {
	for (const link of links) {
		if (link.href === path) return [link];
		const inner = route(link.children, path);
		if (inner) return [link, ...inner];
	}
	return null;
}

/**
 * Home, the menu items above the page, and the page itself. A page the menu does not hold sits right
 * under Home. The home page has no trail.
 */
export function buildTrail(menu: TSiteLink[], page: { title: string; path: string; locale: string; isHome: boolean }, homeHref: string): TCrumb[] {
	if (page.isHome) return [];

	const found = route(menu, page.path);
	const above = (found ?? []).slice(0, -1).map((link) => ({ title: link.title, href: link.href }));

	return [{ title: homeLabel(page.locale), href: homeHref }, ...above, { title: page.title, href: null }];
}
