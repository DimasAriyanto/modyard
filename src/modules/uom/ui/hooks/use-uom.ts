import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TCreateUomRequest, TUpdateUomRequest } from '@/modules/uom/contracts';
import * as api from '@/modules/uom/ui/apis/uom.api';

const keys = {
	all: ['uoms'] as const,
	list: (params?: object) => ['uoms', 'list', params] as const,
};

export const useUoms = (params?: { page?: number; limit?: number; search?: string }) =>
	useQuery({ queryKey: keys.list(params), queryFn: () => api.getUoms(params) });

/** A change that makes the lists load again */
function useChange<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
	const queryClient = useQueryClient();

	return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }) });
}

export const useSaveUom = () =>
	useChange(({ id, data }: { id?: string; data: TCreateUomRequest | TUpdateUomRequest }) =>
		id ? api.updateUom(id, data) : api.createUom(data as TCreateUomRequest),
	);

export const useDeleteUom = () => useChange((id: string) => api.deleteUom(id));
