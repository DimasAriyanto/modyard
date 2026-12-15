import { client, handleResponse } from '@/libs/api';
import type { TTax, TCreateTaxRequest, TUpdateTaxRequest } from '@/modules/tax/contracts';

const endpoint = () => client.api.v1['taxes'];

export const getTaxes = (params?: { page?: number; limit?: number; search?: string }) =>
	handleResponse<TTax[]>(endpoint().$get({ query: params as Record<string, string> }));

export const createTax = (json: TCreateTaxRequest) => handleResponse<TTax>(endpoint().$post({ json }));

export const updateTax = (id: string, json: TUpdateTaxRequest) =>
	handleResponse<TTax>(endpoint()[':id'].$put({ param: { id }, json } as { param: { id: string }; json: TUpdateTaxRequest }));

export const deleteTax = (id: string) => handleResponse<null>(endpoint()[':id'].$delete({ param: { id } }));
