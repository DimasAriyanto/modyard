import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TCreateTaxRequest, TUpdateTaxRequest } from '@/modules/tax/contracts';
import * as api from '@/modules/tax/ui/apis/tax.api';

const keys = {
	all: ['taxes'] as const,
	list: (params?: object) => ['taxes', 'list', params] as const,
};

export const useTaxes = (params?: { page?: number; limit?: number; search?: string }) =>
	useQuery({ queryKey: keys.list(params), queryFn: () => api.getTaxes(params) });

/** A change that makes the lists load again */
function useChange<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }) });
}

export const useSaveTax = () =>
	useChange(({ id, data }: { id?: string; data: TCreateTaxRequest | TUpdateTaxRequest }) =>
		id ? api.updateTax(id, data) : api.createTax(data as TCreateTaxRequest),
	);

export const useDeleteTax = () => useChange((id: string) => api.deleteTax(id));
