import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as productApi from '@/modules/product/ui/apis/product.api';
import type { TCreateProductRequest, TUpdateProductRequest } from '@/modules/product/contracts';

export const productKeys = {
	all: ['products'] as const,
	unitOptions: () => [...productKeys.all, 'unit-options'] as const,
	list: (params?: { page?: number; limit?: number; search?: string; type?: string }) => [...productKeys.all, 'list', params] as const,
};

export function useProducts(params?: { page?: number; limit?: number; search?: string; type?: string }) {
	return useQuery({
		queryKey: productKeys.list(params),
		queryFn: () => productApi.getProducts(params),
	});
}

export function useCreateProduct(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: TCreateProductRequest) => productApi.createProduct(data),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: productKeys.all });
			options?.onSuccess?.();
		},
	});
}

export function useUpdateProduct(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ id, data }: { id: string; data: TUpdateProductRequest }) => productApi.updateProduct(id, data),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: productKeys.all });
			options?.onSuccess?.();
		},
	});
}

export function useDeleteProduct(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) => productApi.deleteProduct(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: productKeys.all });
			options?.onSuccess?.();
		},
	});
}

export function useUnitOptions() {
	return useQuery({
		queryKey: productKeys.unitOptions(),
		queryFn: () => productApi.getUnitOptions(),
	});
}
