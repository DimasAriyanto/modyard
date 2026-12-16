import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoiceKeys } from '@/modules/invoice/ui/public';
import type { TRentalAction, TRentalRequest, TUnitRequest } from '@/modules/rental/contracts';
import * as rentalApi from '@/modules/rental/ui/apis/rental.api';

export const rentalKeys = {
	all: ['rentals'] as const,
	list: (params?: rentalApi.TRentalListParams) => [...rentalKeys.all, 'list', params] as const,
	detail: (id: string) => [...rentalKeys.all, 'detail', id] as const,
	availability: (from?: string) => [...rentalKeys.all, 'availability', from] as const,
	freeStock: (params: rentalApi.TFreeStockParams | null) => [...rentalKeys.all, 'free-stock', params] as const,
	summary: () => [...rentalKeys.all, 'summary'] as const,
	units: () => [...rentalKeys.all, 'units'] as const,
	products: () => [...rentalKeys.all, 'product-options'] as const,
	customerOptions: () => [...rentalKeys.all, 'customer-options'] as const,
};

export function useRentals(params?: rentalApi.TRentalListParams) {
	// Invoice status shown here changes on other screens
	return useQuery({ queryKey: rentalKeys.list(params), queryFn: () => rentalApi.getRentals(params), staleTime: 0 });
}

export function useRental(id: string | null) {
	return useQuery({
		queryKey: rentalKeys.detail(id ?? ''),
		queryFn: () => rentalApi.getRentalById(id as string),
		enabled: !!id,
		// The edit form copies this into local state, so it must never start from a stale copy
		gcTime: 0,
	});
}

export function useAvailability(from?: string) {
	return useQuery({ queryKey: rentalKeys.availability(from), queryFn: () => rentalApi.getAvailability(from), staleTime: 0 });
}

/** Pass `null` while the form does not yet name a unit and a valid range */
export function useFreeStock(params: rentalApi.TFreeStockParams | null) {
	return useQuery({
		queryKey: rentalKeys.freeStock(params),
		queryFn: () => rentalApi.getFreeStock(params as rentalApi.TFreeStockParams),
		enabled: !!params,
		staleTime: 0,
	});
}

export function useRentalSummary() {
	return useQuery({ queryKey: rentalKeys.summary(), queryFn: rentalApi.getRentalSummary });
}

export function useProductOptions() {
	return useQuery({ queryKey: rentalKeys.products(), queryFn: rentalApi.getProductOptions });
}

export function useUnits() {
	return useQuery({ queryKey: rentalKeys.units(), queryFn: rentalApi.getUnits });
}

// Customers change on other screens, so refetch each time the form opens
export function useCustomerOptions() {
	return useQuery({ queryKey: rentalKeys.customerOptions(), queryFn: rentalApi.getCustomerOptions, gcTime: 0 });
}

function useRentalMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>, onSuccess?: () => void) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: rentalKeys.all });
			onSuccess?.();
		},
	});
}

export function useSaveRental(options?: { onSuccess?: () => void }) {
	return useRentalMutation(
		({ id, data }: { id: string | null; data: TRentalRequest }) => (id ? rentalApi.updateRental(id, data) : rentalApi.createRental(data)),
		options?.onSuccess,
	);
}

export function useRentalAction(options?: { onSuccess?: () => void }) {
	return useRentalMutation(
		({ id, action }: { id: string; action: TRentalAction }) => rentalApi.applyRentalAction(id, action),
		options?.onSuccess,
	);
}

export function useInvoiceRental(options?: { onSuccess?: () => void }) {
	const queryClient = useQueryClient();

	return useRentalMutation(
		(id: string) => rentalApi.invoiceRental(id),
		() => {
			queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
			options?.onSuccess?.();
		},
	);
}

export function useSaveUnit(options?: { onSuccess?: () => void }) {
	return useRentalMutation(
		({ id, data }: { id: string | null; data: TUnitRequest }) => (id ? rentalApi.updateUnit(id, data) : rentalApi.createUnit(data)),
		options?.onSuccess,
	);
}

export function useDeleteUnit() {
	return useRentalMutation((id: string) => rentalApi.deleteUnit(id));
}
