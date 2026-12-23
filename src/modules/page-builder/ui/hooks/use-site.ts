import { useQuery } from '@tanstack/react-query';
import * as siteApi from '@/modules/page-builder/ui/apis/site.api';

export const useMenuGroups = () => useQuery({ queryKey: ['menus'], queryFn: () => siteApi.getMenuGroups() });

/** The items of a menu whose target visitors cannot reach. Content changes on other screens, so it is asked again each time */
export const useMenuProblems = (id: string) => useQuery({ queryKey: ['menus', 'problems', id], queryFn: () => siteApi.getMenuProblems(id), refetchOnMount: 'always' });

export const useMenuReferences = (type: 'page' | 'post' | 'category' | null, locale: string) =>
	useQuery({ queryKey: ['menus', 'references', type, locale], queryFn: () => siteApi.getMenuReferences(type!, locale), enabled: !!type });

export const useSeoEntries = () => useQuery({ queryKey: ['seo'], queryFn: () => siteApi.getSeoEntries() });

// Forms copy these once, so refetching behind their back would only mislead
export const useTheme = () => useQuery({ queryKey: ['site', 'theme'], queryFn: () => siteApi.getTheme(), refetchOnWindowFocus: false });
export const useInformation = () => useQuery({ queryKey: ['site', 'information'], queryFn: () => siteApi.getInformation(), refetchOnWindowFocus: false });

export const useSeoTargets = (type: 'page' | 'post' | null, locale: string) =>
	useQuery({ queryKey: ['seo', 'targets', type, locale], queryFn: () => siteApi.getSeoTargets(type!, locale), enabled: !!type });

// Content changes on other screens, so the dashboard asks again every time it is opened
export const useWebsiteSummary = () =>
	useQuery({ queryKey: ['site', 'dashboard'], queryFn: () => siteApi.getWebsiteSummary(), refetchOnMount: 'always' });
