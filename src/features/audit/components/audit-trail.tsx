'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthContext } from '@/contexts/auth-context';
import { useAuditLogs } from '@/features/audit/hooks/use-audit';
import { AuditChanges, actionLabel } from './audit-changes';

const STEP = 20;

/** Whether the signed-in user may read the audit log */
export function useCanViewAudit() {
	const { role, permissions } = useAuthContext();

	return role === 'admin' || (permissions ?? []).includes('menu.audit.view');
}

function TrailBody({ entity, entityId }: { entity: string; entityId: string }) {
	const [limit, setLimit] = useState(STEP);
	const { data, isLoading, isError } = useAuditLogs({ entity, entity_id: entityId, limit });
	const rows = data?.data ?? [];
	const total = data?.meta?.pagination?.total ?? 0;

	if (isLoading) return <Skeleton className="h-32 w-full" />;
	if (isError) return <p className="text-destructive text-sm">The history could not be loaded.</p>;
	if (!rows.length) return <EmptyState title="No history yet" description="Changes made from now on appear here." />;

	return (
		<div className="grid gap-4">
			<ol className="grid gap-4">
				{rows.map((row) => (
					<li key={row.id} className="border-border grid gap-1.5 border-l-2 pl-4">
						<p className="text-sm">
							<span className="font-medium">{actionLabel(row.action)}</span>
							<span className="text-muted-foreground"> by {row.actor_name ?? row.actor_email ?? 'the system'} · {row.created_at.slice(0, 16)}</span>
						</p>
						<AuditChanges changes={row.changes} />
					</li>
				))}
			</ol>
			{rows.length < total && (
				<Button variant="outline" size="sm" onClick={() => setLimit((current) => current + STEP)}>
					Show more
				</Button>
			)}
		</div>
	);
}

/**
 * A "History" button that opens the changes made to one record, newest first.
 * Shows nothing to users who may not read the audit log.
 */
export function AuditTrail({ entity, entityId, label }: { entity: string; entityId: string; label?: string }) {
	const [open, setOpen] = useState(false);
	const allowed = useCanViewAudit();

	if (!allowed) return null;

	return (
		<>
			<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setOpen(true)} title="History" aria-label={`History of ${label ?? entity}`}>
				<History className="size-4" />
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[560px]">
					<DialogHeader>
						<DialogTitle>History</DialogTitle>
						<DialogDescription>{label ?? 'Changes made to this record'}</DialogDescription>
					</DialogHeader>
					{open && <TrailBody entity={entity} entityId={entityId} />}
				</DialogContent>
			</Dialog>
		</>
	);
}
