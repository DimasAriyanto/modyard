import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TCreateCompanyRequest, TUpdateCompanyRequest } from '@/modules/company/contracts';
import * as api from '@/modules/company/ui/apis/company.api';

const keys = {
	all: ['companies'] as const,
	list: (params?: object) => ['companies', 'list', params] as const,
};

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
