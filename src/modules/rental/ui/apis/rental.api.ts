import { client, handleResponse } from '@/libs/api';
import type {
	TAvailability,
	TRental,
	TRentalAction,
	TRentalCustomerOption,
	TRentalRequest,
	TRentalStatus,
	TRentalSummary,
	TRentalProductOption,
	TUnit,
	TUnitRequest,
} from '@/modules/rental/contracts';
import type { ApiSuccessResponse } from '@/types/api-response';

export type TRentalListParams = { page?: number; limit?: number; search?: string; status?: TRentalStatus; unit_id?: string };

export type TFreeStockParams = { unit_id: string; start: string; end: string; exclude?: string };

const rentals = () => client.api.v1.rentals;

export async function getRentals(params?: TRentalListParams): Promise<ApiSuccessResponse<TRental[]>> {
	return handleResponse<TRental[]>(rentals().$get({ query: params as Record<string, string> }));
}

export async function getRentalById(id: string): Promise<ApiSuccessResponse<TRental>> {
	return handleResponse<TRental>(rentals()[':id'].$get({ param: { id } }));
}

export async function getAvailability(from?: string): Promise<ApiSuccessResponse<TAvailability>> {
	return handleResponse<TAvailability>(rentals().availability.$get({ query: from ? { from } : {} } as { query: Record<string, string> }));
}

export async function getFreeStock(params: TFreeStockParams): Promise<ApiSuccessResponse<{ free: number }>> {
	return handleResponse<{ free: number }>(rentals()['free-stock'].$get({ query: params } as { query: Record<string, string> }));
}

export async function getRentalSummary(): Promise<ApiSuccessResponse<TRentalSummary>> {
	return handleResponse<TRentalSummary>(rentals().summary.$get());
}

export async function getCustomerOptions(): Promise<ApiSuccessResponse<TRentalCustomerOption[]>> {
	return handleResponse<TRentalCustomerOption[]>(rentals().lookup.customers.$get());
}

export async function createRental(data: TRentalRequest): Promise<ApiSuccessResponse<TRental>> {
	return handleResponse<TRental>(rentals().$post({ json: data }));
}

export async function updateRental(id: string, data: TRentalRequest): Promise<ApiSuccessResponse<TRental>> {
	return handleResponse<TRental>(rentals()[':id'].$put({ param: { id }, json: data } as { param: { id: string }; json: TRentalRequest }));
}

export async function applyRentalAction(id: string, action: TRentalAction): Promise<ApiSuccessResponse<TRental>> {
	return handleResponse<TRental>(
		rentals()[':id'].actions.$post({ param: { id }, json: { action } } as { param: { id: string }; json: { action: TRentalAction } })
	);
}

export async function invoiceRental(id: string): Promise<ApiSuccessResponse<TRental>> {
	return handleResponse<TRental>(rentals()[':id'].invoice.$post({ param: { id } }));
}

export async function getProductOptions(): Promise<ApiSuccessResponse<TRentalProductOption[]>> {
	return handleResponse<TRentalProductOption[]>(rentals().lookup.products.$get());
}

export async function getUnits(): Promise<ApiSuccessResponse<TUnit[]>> {
	return handleResponse<TUnit[]>(rentals().units.$get());
}

export async function createUnit(data: TUnitRequest): Promise<ApiSuccessResponse<TUnit>> {
	return handleResponse<TUnit>(rentals().units.$post({ json: data }));
}

export async function updateUnit(id: string, data: TUnitRequest): Promise<ApiSuccessResponse<TUnit>> {
	return handleResponse<TUnit>(rentals().units[':id'].$put({ param: { id }, json: data } as { param: { id: string }; json: TUnitRequest }));
}

export async function deleteUnit(id: string): Promise<ApiSuccessResponse<null>> {
	return handleResponse<null>(rentals().units[':id'].$delete({ param: { id } }));
}
