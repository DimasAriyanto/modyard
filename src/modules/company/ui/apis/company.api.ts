import { client, handleResponse } from '@/libs/api';
import type { TCompany, TCompanyAccess, TCreateCompanyRequest, TUpdateCompanyRequest } from '@/modules/company/contracts';

const endpoint = () => client.api.v1['companies'];

export const getCompanies = (params?: { page?: number; limit?: number; search?: string }) =>
	handleResponse<TCompany[]>(endpoint().$get({ query: params as Record<string, string> }));

export const getMyCompanies = () => handleResponse<TCompanyAccess[]>(endpoint().mine.$get());

export const setActiveCompanies = (company_ids: string[]) =>
	handleResponse<TCompanyAccess[]>(endpoint().active.$put({ json: { company_ids } }));

export const createCompany = (json: TCreateCompanyRequest) => handleResponse<TCompany>(endpoint().$post({ json }));

export const updateCompany = (id: string, json: TUpdateCompanyRequest) =>
	handleResponse<TCompany>(endpoint()[':id'].$put({ param: { id }, json } as { param: { id: string }; json: TUpdateCompanyRequest }));

export const deleteCompany = (id: string) => handleResponse<null>(endpoint()[':id'].$delete({ param: { id } }));
