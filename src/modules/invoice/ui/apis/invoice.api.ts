import { client, handleResponse } from '@/libs/api';
import type {
	TInvoice,
	TInvoiceAction,
	TInvoiceCustomerOption,
	TInvoiceDetail,
	TInvoiceProductOption,
	TInvoiceTaxOption,
	TInvoiceRequest,
	TInvoiceStatus,
	TInvoiceSummary,
} from '@/modules/invoice/contracts';
import type { ApiSuccessResponse } from '@/types/api-response';

export type TInvoiceListParams = { page?: number; limit?: number; search?: string; status?: TInvoiceStatus };

const invoices = () => client.api.v1.invoices;

export async function getInvoices(params?: TInvoiceListParams): Promise<ApiSuccessResponse<TInvoice[]>> {
	return handleResponse<TInvoice[]>(invoices().$get({ query: params as Record<string, string> }));
}

export async function getInvoiceById(id: string): Promise<ApiSuccessResponse<TInvoiceDetail>> {
	return handleResponse<TInvoiceDetail>(invoices()[':id'].$get({ param: { id } }));
}

export async function getInvoiceSummary(): Promise<ApiSuccessResponse<TInvoiceSummary>> {
	return handleResponse<TInvoiceSummary>(invoices().summary.$get());
}

export async function getCustomerOptions(): Promise<ApiSuccessResponse<TInvoiceCustomerOption[]>> {
	return handleResponse<TInvoiceCustomerOption[]>(invoices().lookup.customers.$get());
}

export async function getProductOptions(): Promise<ApiSuccessResponse<TInvoiceProductOption[]>> {
	return handleResponse<TInvoiceProductOption[]>(invoices().lookup.products.$get());
}

export async function getTaxOptions(): Promise<ApiSuccessResponse<TInvoiceTaxOption[]>> {
	return handleResponse<TInvoiceTaxOption[]>(invoices().lookup.taxes.$get());
}

export async function createInvoice(data: TInvoiceRequest): Promise<ApiSuccessResponse<TInvoiceDetail>> {
	return handleResponse<TInvoiceDetail>(invoices().$post({ json: data }));
}

export async function updateInvoice(id: string, data: TInvoiceRequest): Promise<ApiSuccessResponse<TInvoiceDetail>> {
	return handleResponse<TInvoiceDetail>(
		invoices()[':id'].$put({ param: { id }, json: data } as { param: { id: string }; json: TInvoiceRequest })
	);
}

export async function applyInvoiceAction(id: string, action: TInvoiceAction): Promise<ApiSuccessResponse<TInvoiceDetail>> {
	return handleResponse<TInvoiceDetail>(
		invoices()[':id'].actions.$post({ param: { id }, json: { action } } as { param: { id: string }; json: { action: TInvoiceAction } })
	);
}

export async function deleteInvoice(id: string): Promise<ApiSuccessResponse<null>> {
	return handleResponse<null>(invoices()[':id'].$delete({ param: { id } }));
}
