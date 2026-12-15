import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TCreateCompanyRequest, TSetCompanyUsersRequest, TUpdateCompanyRequest } from '@/modules/company/contracts';
import * as api from '@/modules/company/ui/apis/company.api';

const keys = {
	all: ['companies'] as const,
	mine: ['companies', 'mine'] as const,
	list: (params?: object) => ['companies', 'list', params] as const,
};

export const useMyCompanies = () => useQuery({ queryKey: keys.mine, queryFn: api.getMyCompanies });

export const useCompanyUsers = (id: string) => useQuery({ queryKey: ['companies', 'users', id], queryFn: () => api.getCompanyUsers(id) });

export const useSaveCompanyUsers = (id: string) => useChange((data: TSetCompanyUsersRequest) => api.setCompanyUsers(id, data));

export const useCompanies = (params?: { page?: number; limit?: number; search?: string }) =>
	useQuery({ queryKey: keys.list(params), queryFn: () => api.getCompanies(params) });

/** A change that makes the lists load again */
function useChange<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }) });
}

export const useSaveCompany = () =>
	useChange(({ id, data }: { id?: string; data: TCreateCompanyRequest | TUpdateCompanyRequest }) =>
		id ? api.updateCompany(id, data) : api.createCompany(data as TCreateCompanyRequest),
	);

export const useDeleteCompany = () => useChange((id: string) => api.deleteCompany(id));
