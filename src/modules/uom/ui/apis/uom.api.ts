import { client, handleResponse } from '@/libs/api';
import type { TUom, TCreateUomRequest, TUpdateUomRequest } from '@/modules/uom/contracts';

const endpoint = () => client.api.v1['uoms'];

export const getUoms = (params?: { page?: number; limit?: number; search?: string }) =>
	handleResponse<TUom[]>(endpoint().$get({ query: params as Record<string, string> }));

export const createUom = (json: TCreateUomRequest) => handleResponse<TUom>(endpoint().$post({ json }));

export const updateUom = (id: string, json: TUpdateUomRequest) =>
	handleResponse<TUom>(endpoint()[':id'].$put({ param: { id }, json } as { param: { id: string }; json: TUpdateUomRequest }));

export const deleteUom = (id: string) => handleResponse<null>(endpoint()[':id'].$delete({ param: { id } }));
