import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '@/contexts/auth-context';
import type { TMenuPermissionKey } from '@/constants/permissions';
import * as contentApi from '@/modules/page-builder/ui/apis/content.api';

export const contentKeys = {
	categories: (params?: object) => ['post-categories', params] as const,
	collections: (kind: contentApi.TCollectionKind, params?: object) => ['collections', kind, params] as const,
};

export function useCan(permission: TMenuPermissionKey) {
	const { role, permissions } = useAuthContext();

	return role === 'admin' || (permissions ?? []).includes(permission);
}

export const useCategories = (params: { locale?: string; search?: string } = {}) =>
	useQuery({ queryKey: contentKeys.categories(params), queryFn: () => contentApi.getCategories(params) });

export const useCollections = (kind: contentApi.TCollectionKind, params: { page?: number; limit?: number; search?: string; status?: string } = {}) =>
	useQuery({ queryKey: contentKeys.collections(kind, params), queryFn: () => contentApi.getCollections(kind, params) });

/** A write that refreshes everything under `key` */
export function useContentMutation<TInput, TResult>(key: 'post-categories' | 'collections' | 'menus' | 'seo' | 'site' | 'forms' | 'redirects', mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: [key] }) });
}
