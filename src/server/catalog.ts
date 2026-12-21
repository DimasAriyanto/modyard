/**
 * Things for sale or hire that the website can list. The module that owns them registers a source;
 * the module that shows them asks here, so neither depends on the other.
 */
import type { TCatalogItem } from '@/contracts/catalog';

export type TCatalogSource = {
	key: string;
	label: string;
	/** What an editor can choose from. Only what is switched on for the website */
	options: () => Promise<{ id: string; label: string }[]>;
	/** Public data of the chosen items. Items no longer on offer are left out */
	resolve: (ids: string[]) => Promise<TCatalogItem[]>;
	/** One item for its own page, under the same rule as `resolve` */
	find: (id: string) => Promise<TCatalogItem | null>;
	/** Every item that has its own page, with when it last changed, for the sitemap. Same rule as `find` */
	listed: () => Promise<{ id: string; updated_at: string }[]>;
};

const sources = new Map<string, TCatalogSource>();

export const registerCatalogSource = (source: TCatalogSource) => void sources.set(source.key, source);

export const findCatalogSource = (key: string) => sources.get(key);

export const listCatalogSources = () => [...sources.values()];
