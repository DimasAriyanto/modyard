import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as pageApi from '@/modules/page-builder/ui/apis/page.api';
import {
	flattenElements,
	type TBlockData,
	type TCreatePageRequest,
	type TCreatePostRequest,
	type TEntryType,
	type TPageDocument,
	type TSavePageDocumentRequest,
	type TUpdatePageRequest,
	type TUpdatePostRequest,
} from '@/modules/page-builder/contracts';
import type { TApplySitePackageRequest } from '@/modules/page-builder/site-contracts';
import type { TContentLocale } from '@/contracts';

export const pageKeys = {
	all: ['pages'] as const,
	list: (type: TEntryType, params?: pageApi.TEntryListParams) => [...pageKeys.all, 'list', type, params] as const,
	detail: (type: TEntryType, id: string) => [...pageKeys.all, 'detail', type, id] as const,
};

export function usePages(type: TEntryType, params?: pageApi.TEntryListParams) {
	return useQuery({ queryKey: pageKeys.list(type, params), queryFn: () => pageApi.getPages(type, params) });
}

export const useSystemPages = () => useQuery({ queryKey: [...pageKeys.all, 'system'], queryFn: () => pageApi.getSystemPages() });

export function usePage(type: TEntryType, id: string) {
	// The editor works on its own copy, so refetching behind its back would only mislead
	return useQuery({ queryKey: pageKeys.detail(type, id), queryFn: () => pageApi.getPage(type, id), refetchOnWindowFocus: false, gcTime: 0 });
}

/** What the blocks of a document list. Asked again only when one of those blocks changes */
export function useBlockData(document: TPageDocument, locale: string): TBlockData | undefined {
	const listing = document.sections.filter(
		({ block, columns }) =>
			(block && ['latest-posts', 'post-list', 'album', 'downloads', 'catalog'].includes(block.type)) ||
			columns?.some((column) => flattenElements(column.elements).some((element) => element.type === 'form')),
	);
	const { data } = useQuery({
		queryKey: [...pageKeys.all, 'blocks', locale, listing.map(({ id, block, columns }) => [id, block ?? columns.flatMap((column) => flattenElements(column.elements).filter((element) => element.type === 'form'))])],
		queryFn: () => pageApi.getBlockData({ locale: locale as TContentLocale, document: { sections: listing } }),
		enabled: listing.length > 0,
		placeholderData: (previous) => previous,
	});

	return data;
}

export const useCatalogSources = () => useQuery({ queryKey: [...pageKeys.all, 'catalog-sources'], queryFn: () => pageApi.getCatalogSources(), staleTime: 60_000 });

export const useSitePackages = (locale: TContentLocale, enabled = true) =>
	useQuery({ queryKey: [...pageKeys.all, 'packages', locale], queryFn: () => pageApi.getSitePackages(locale), enabled });

function usePageMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn,
		onSuccess: () => queryClient.invalidateQueries({ queryKey: [...pageKeys.all, 'list'] }),
	});
}

export const useCreatePage = () => usePageMutation((data: TCreatePageRequest) => pageApi.createPage(data));
export const useUpdatePage = () => usePageMutation(({ id, data }: { id: string; data: TUpdatePageRequest }) => pageApi.updatePage(id, data));
export const useCreatePost = () => usePageMutation((data: TCreatePostRequest) => pageApi.createPost(data));
export const useUpdatePost = () => usePageMutation(({ id, data }: { id: string; data: TUpdatePostRequest }) => pageApi.updatePost(id, data));
export const useSavePageDocument = (type: TEntryType) =>
	usePageMutation(({ id, data }: { id: string; data: TSavePageDocumentRequest }) => pageApi.savePageDocument(type, id, data));
export const useCreateTranslation = (type: TEntryType) =>
	usePageMutation(({ id, locale }: { id: string; locale: TContentLocale }) => pageApi.createTranslation(type, id, locale));
export const usePublishPage = (type: TEntryType) => usePageMutation((id: string) => pageApi.publishPage(type, id));
export const useUnpublishPage = (type: TEntryType) => usePageMutation((id: string) => pageApi.unpublishPage(type, id));
export const useDeletePage = (type: TEntryType) => usePageMutation((id: string) => pageApi.deletePage(type, id));
export function useApplySitePackage() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: TApplySitePackageRequest) => pageApi.applySitePackage(data),
		// New pages, and maybe a new form and menu
		onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: pageKeys.all }), queryClient.invalidateQueries({ queryKey: ['menus'] }), queryClient.invalidateQueries({ queryKey: ['forms'] })]),
	});
}

export function useAddPageToMenu() {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn: (id: string) => pageApi.addPageToMenu(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['menus'] }) });
}
