import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '@/contexts/auth-context';
import type { TMenuPermissionKey } from '@/constants/permissions';
import * as contentApi from '@/modules/page-builder/ui/apis/content.api';

export const contentKeys = {
	categories: (params?: object) => ['post-categories', params] as const,
	collections: (kind: contentApi.TCollectionKind, params?: object) => ['collections', kind, params] as const,
	assets: (params?: object) => ['media', 'assets', params] as const,
	folders: ['media', 'folders'] as const,
	assetUsage: (id?: string) => ['media', 'usage', id] as const,
};

export function useCan(permission: TMenuPermissionKey) {
	const { role, permissions } = useAuthContext();

	return role === 'admin' || (permissions ?? []).includes(permission);
}

export const useCategories = (params: { locale?: string; search?: string } = {}) =>
	useQuery({ queryKey: contentKeys.categories(params), queryFn: () => contentApi.getCategories(params) });

export const useCollections = (kind: contentApi.TCollectionKind, params: { page?: number; limit?: number; search?: string; status?: string } = {}) =>
	useQuery({ queryKey: contentKeys.collections(kind, params), queryFn: () => contentApi.getCollections(kind, params) });

export const useAssets = (params: { page?: number; limit?: number; search?: string; folder_id?: string; images?: boolean }) =>
	useQuery({ queryKey: contentKeys.assets(params), queryFn: () => contentApi.getAssets(params), placeholderData: (previous) => previous });

/** The pages and posts that use a file. Nothing is asked until there is a file */
export const useAssetUsage = (id?: string) =>
	useQuery({ queryKey: contentKeys.assetUsage(id), queryFn: () => contentApi.getAssetUsage(id!), enabled: !!id });

export const useFolders = () => useQuery({ queryKey: contentKeys.folders, queryFn: () => contentApi.getFolders() });

/** A write that refreshes everything under `key` */
export function useContentMutation<TInput, TResult>(key: 'post-categories' | 'collections' | 'media' | 'menus' | 'seo' | 'site' | 'forms' | 'redirects', mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: [key] }) });
}
