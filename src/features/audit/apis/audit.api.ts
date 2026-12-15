import { client, handleResponse } from '@/libs/api';
import type { TAuditLog } from '@/contracts';
import type { ApiSuccessResponse } from '@/types/api-response';

export type TAuditListParams = {
	page?: number;
	limit?: number;
	search?: string;
	entity?: string;
	entity_id?: string;
	action?: string;
	actor_id?: string;
	from?: string;
	to?: string;
};

const logs = () => client.api.v1['audit-logs'];

export async function getAuditLogs(params?: TAuditListParams): Promise<ApiSuccessResponse<TAuditLog[]>> {
	return handleResponse<TAuditLog[]>(logs().$get({ query: params as Record<string, string> }));
}

export async function getAuditEntities(): Promise<ApiSuccessResponse<string[]>> {
	return handleResponse<string[]>(logs().entities.$get());
}
