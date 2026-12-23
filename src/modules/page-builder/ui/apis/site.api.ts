import { client, handleResponse } from '@/libs/api';
import type { TContentLocale } from '@/contracts';
import type { TSite } from '@/types/site';
import type {
	TCreateMenuGroupRequest,
	TInformation,
	TMenuGroup,
	TMenuProblems,
	TMenuReference,
	TSaveMenuItemsRequest,
	TTranslateMenuGroupRequest,
	TSaveSeoRequest,
	TSeoEntry,
	TSitemapPath,
	TTheme,
	TWebsiteSummary,
	TUpdateMenuGroupRequest,
} from '@/modules/page-builder/site-contracts';

const menus = () => client.api.v1.menus;
const site = () => client.api.v1.site;

export const getWebsiteSummary = () => handleResponse<TWebsiteSummary>(site().dashboard.$get());

// The client types path parameters only, so bodies and queries are cast
type TWithJson<T> = { param: { id: string }; json: T };

// ---------- menus ----------

export const getMenuGroups = () => handleResponse<TMenuGroup[]>(menus().$get());
export const getMenuGroup = (id: string) => handleResponse<TMenuGroup>(menus()[':id'].$get({ param: { id } }));
export const getMenuProblems = (id: string) => handleResponse<TMenuProblems>(menus()[':id'].problems.$get({ param: { id } }));
export const createMenuGroup = (json: TCreateMenuGroupRequest) => handleResponse<TMenuGroup>(menus().$post({ json }));
export const updateMenuGroup = (id: string, json: TUpdateMenuGroupRequest) =>
	handleResponse<TMenuGroup>(menus()[':id'].$put({ param: { id }, json } as TWithJson<TUpdateMenuGroupRequest>));
export const createMenuTranslation = (id: string, json: TTranslateMenuGroupRequest) =>
	handleResponse<TMenuGroup>(menus()[':id'].translations.$post({ param: { id }, json } as TWithJson<TTranslateMenuGroupRequest>));
export const saveMenuItems = (id: string, json: TSaveMenuItemsRequest) =>
	handleResponse<TMenuGroup>(menus()[':id'].items.$put({ param: { id }, json } as TWithJson<TSaveMenuItemsRequest>));
export const deleteMenuGroup = (id: string) => handleResponse<null>(menus()[':id'].$delete({ param: { id } }));
export const getMenuReferences = (type: 'page' | 'post' | 'category', locale: string) => {
	const args = { query: { type, locale } } as unknown as Record<string, never>;

	return handleResponse<TMenuReference[]>(menus().references.$get(args));
};

// ---------- SEO ----------

export const getSeoEntries = () => handleResponse<TSeoEntry[]>(client.api.v1.seo.$get());
export const saveSeo = (json: TSaveSeoRequest) => handleResponse<unknown>(client.api.v1.seo.$put({ json }));
export const deleteSeo = (id: string) => handleResponse<null>(client.api.v1.seo[':id'].$delete({ param: { id } }));

// ---------- theme and information ----------

export const getTheme = () => handleResponse<TTheme>(site().theme.$get());
export const saveTheme = (json: TTheme) => handleResponse<TTheme>(site().theme.$put({ json }));
export const getInformation = () => handleResponse<TInformation>(site().information.$get());
export const saveInformation = (json: TInformation) => handleResponse<TInformation>(site().information.$put({ json }));

// ---------- the public site ----------

export async function getPublicSite(locale: TContentLocale) {
	const args = { query: { locale } } as unknown as Record<string, never>;

	return (await handleResponse<TSite>(site().public.$get(args))).data;
}

export const getSitemapPaths = async () => (await handleResponse<TSitemapPath[]>(site().public.sitemap.$get())).data;

export const getSeoTargets = (type: 'page' | 'post', locale: string) => {
	const args = { query: { type, locale } } as unknown as Record<string, never>;

	return handleResponse<TMenuReference[]>(client.api.v1.seo.targets.$get(args));
};
