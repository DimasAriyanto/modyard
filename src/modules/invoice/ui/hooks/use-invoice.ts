import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as invoiceApi from '@/modules/invoice/ui/apis/invoice.api';
import type { TInvoiceAction, TInvoiceRequest } from '@/modules/invoice/contracts';

export const invoiceKeys = {
	all: ['invoices'] as const,
	list: (params?: invoiceApi.TInvoiceListParams) => [...invoiceKeys.all, 'list', params] as const,
	detail: (id: string) => [...invoiceKeys.all, 'detail', id] as const,
	summary: () => [...invoiceKeys.all, 'summary'] as const,
	customerOptions: () => [...invoiceKeys.all, 'customer-options'] as const,
	productOptions: () => [...invoiceKeys.all, 'product-options'] as const,
	taxOptions: () => [...invoiceKeys.all, 'tax-options'] as const,
};

export function useInvoices(params?: invoiceApi.TInvoiceListParams) {
	return useQuery({ queryKey: invoiceKeys.list(params), queryFn: () => invoiceApi.getInvoices(params) });
}

export function useInvoice(id: string | null) {
	return useQuery({
		queryKey: invoiceKeys.detail(id ?? ''),
		queryFn: () => invoiceApi.getInvoiceById(id as string),
		enabled: !!id,
		// The edit form copies this into local state, so it must never start from a stale copy
		gcTime: 0,
	});
}

export function useInvoiceSummary() {
	return useQuery({ queryKey: invoiceKeys.summary(), queryFn: invoiceApi.getInvoiceSummary });
}

// Customers and products change on other screens, so refetch each time the form opens
export function useCustomerOptions() {
	return useQuery({ queryKey: invoiceKeys.customerOptions(), queryFn: invoiceApi.getCustomerOptions, gcTime: 0 });
}

export function useProductOptions() {
	return useQuery({ queryKey: invoiceKeys.productOptions(), queryFn: invoiceApi.getProductOptions, gcTime: 0 });
}

export function useTaxOptions() {
	return useQuery({ queryKey: invoiceKeys.taxOptions(), queryFn: invoiceApi.getTaxOptions, gcTime: 0 });
}

function useInvoiceMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>, onSuccess?: () => void) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
			onSuccess?.();
		},
	});
}

export function useSaveInvoice(options?: { onSuccess?: () => void }) {
	return useInvoiceMutation(
		({ id, data }: { id: string | null; data: TInvoiceRequest }) =>
			id ? invoiceApi.updateInvoice(id, data) : invoiceApi.createInvoice(data),
		options?.onSuccess,
	);
}

export function useInvoiceAction(options?: { onSuccess?: () => void }) {
	return useInvoiceMutation(
		({ id, action }: { id: string; action: TInvoiceAction }) => invoiceApi.applyInvoiceAction(id, action),
		options?.onSuccess,
	);
}

export function useDeleteInvoice(options?: { onSuccess?: () => void }) {
	return useInvoiceMutation((id: string) => invoiceApi.deleteInvoice(id), options?.onSuccess);
}
