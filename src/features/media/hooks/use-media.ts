import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as mediaApi from '../apis/media.api';

export const mediaKeys = {
	all: ['media'] as const,
	assets: (params?: object) => ['media', 'assets', params] as const,
	folders: ['media', 'folders'] as const,
	assetUsage: (id?: string) => ['media', 'usage', id] as const,
};

export const useAssets = (params: { page?: number; limit?: number; search?: string; folder_id?: string; images?: boolean; unused?: boolean }) =>
	useQuery({ queryKey: mediaKeys.assets(params), queryFn: () => mediaApi.getAssets(params), placeholderData: (previous) => previous });

/** The records that use a file. Nothing is asked until there is a file */
export const useAssetUsage = (id?: string) =>
	useQuery({ queryKey: mediaKeys.assetUsage(id), queryFn: () => mediaApi.getAssetUsage(id!), enabled: !!id });

export const useFolders = () => useQuery({ queryKey: mediaKeys.folders, queryFn: () => mediaApi.getFolders() });

/** A write to the library; everything under it is fetched again afterwards */
export function useMediaMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: mediaKeys.all }) });
}

/** Whether the stock photo search is set up on the server */
export const useStockStatus = (enabled = true) =>
	useQuery({ queryKey: ['media', 'stock', 'status'], queryFn: mediaApi.getStockStatus, enabled, staleTime: 5 * 60_000 });

/** Nothing is asked until there are words to look for */
export const useStockSearch = (query: string, page: number) =>
	useQuery({
		queryKey: ['media', 'stock', 'search', query, page],
		queryFn: () => mediaApi.searchStockPhotos({ query, page }),
		enabled: query !== '',
		staleTime: 5 * 60_000,
		placeholderData: (previous) => previous,
	});
