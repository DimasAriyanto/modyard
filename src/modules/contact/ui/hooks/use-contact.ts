import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as contactApi from '@/modules/contact/ui/apis/contact.api';
import type { TCreateContactRequest, TUpdateContactRequest } from '@/modules/contact/contracts';

export const contactKeys = {
	all: ['contacts'] as const,
	list: (params?: { page?: number; limit?: number; search?: string; role?: 'customer' | 'supplier' }) => [...contactKeys.all, 'list', params] as const,
};

export function useContacts(params?: { page?: number; limit?: number; search?: string; role?: 'customer' | 'supplier' }) {
	return useQuery({
		queryKey: contactKeys.list(params),
		queryFn: () => contactApi.getContacts(params),
	});
}

export function useCreateContact(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: TCreateContactRequest) => contactApi.createContact(data),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: contactKeys.all });
			options?.onSuccess?.();
		},
	});
}

export function useUpdateContact(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ id, data }: { id: string; data: TUpdateContactRequest }) => contactApi.updateContact(id, data),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: contactKeys.all });
			options?.onSuccess?.();
		},
	});
}

export function useDeleteContact(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) => contactApi.deleteContact(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: contactKeys.all });
			options?.onSuccess?.();
		},
	});
}
