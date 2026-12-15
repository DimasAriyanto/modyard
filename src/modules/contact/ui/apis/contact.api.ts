import { client, handleResponse } from '@/libs/api';
import type { TContact, TCreateContactRequest, TUpdateContactRequest } from '@/modules/contact/contracts';
import type { ApiSuccessResponse } from '@/types/api-response';

export async function getContacts(params?: { page?: number; limit?: number; search?: string; role?: 'customer' | 'supplier' }): Promise<ApiSuccessResponse<TContact[]>> {
	return handleResponse<TContact[]>(client.api.v1.contacts.$get({ query: params as Record<string, string> }));
}

export async function createContact(data: TCreateContactRequest): Promise<ApiSuccessResponse<TContact>> {
	return handleResponse<TContact>(client.api.v1.contacts.$post({ json: data }));
}

export async function updateContact(id: string, data: TUpdateContactRequest): Promise<ApiSuccessResponse<TContact>> {
	return handleResponse<TContact>(
		client.api.v1.contacts[':id'].$put({ param: { id }, json: data } as { param: { id: string }; json: TUpdateContactRequest })
	);
}

export async function deleteContact(id: string): Promise<ApiSuccessResponse<null>> {
	return handleResponse<null>(client.api.v1.contacts[':id'].$delete({ param: { id } }));
}
