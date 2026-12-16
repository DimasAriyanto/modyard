import { client, handleResponse } from '@/libs/api';
import type { TProduct, TProductUnitOption, TCreateProductRequest, TUpdateProductRequest } from '@/modules/product/contracts';
import type { ApiSuccessResponse } from '@/types/api-response';

export async function getProducts(params?: { page?: number; limit?: number; search?: string; type?: string }): Promise<ApiSuccessResponse<TProduct[]>> {
	return handleResponse<TProduct[]>(client.api.v1.products.$get({ query: params as Record<string, string> }));
}

export async function createProduct(data: TCreateProductRequest): Promise<ApiSuccessResponse<TProduct>> {
	return handleResponse<TProduct>(client.api.v1.products.$post({ json: data }));
}

export async function updateProduct(id: string, data: TUpdateProductRequest): Promise<ApiSuccessResponse<TProduct>> {
	return handleResponse<TProduct>(
		client.api.v1.products[':id'].$put({ param: { id }, json: data } as { param: { id: string }; json: TUpdateProductRequest })
	);
}

export async function deleteProduct(id: string): Promise<ApiSuccessResponse<null>> {
	return handleResponse<null>(client.api.v1.products[':id'].$delete({ param: { id } }));
}

export async function getUnitOptions(): Promise<ApiSuccessResponse<TProductUnitOption[]>> {
	return handleResponse<TProductUnitOption[]>(client.api.v1.products.lookup.units.$get());
}
