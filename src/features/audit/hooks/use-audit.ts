import { useQuery } from '@tanstack/react-query';
import * as auditApi from '@/features/audit/apis/audit.api';

export const auditKeys = {
	all: ['audit-logs'] as const,
	list: (params?: auditApi.TAuditListParams) => [...auditKeys.all, 'list', params] as const,
	entities: () => [...auditKeys.all, 'entities'] as const,
};

export function useAuditLogs(params?: auditApi.TAuditListParams, enabled = true) {
	return useQuery({ queryKey: auditKeys.list(params), queryFn: () => auditApi.getAuditLogs(params), enabled });
}

export function useAuditEntities() {
	return useQuery({ queryKey: auditKeys.entities(), queryFn: auditApi.getAuditEntities });
}
