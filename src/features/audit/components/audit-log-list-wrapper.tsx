'use client';

import { parseAsInteger, parseAsString, useQueryState } from 'nuqs';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { PageHeader } from '@/components/page-header';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { TAuditLog } from '@/contracts';
import { useAuditEntities, useAuditLogs } from '@/features/audit/hooks/use-audit';
import { AuditChanges, actionLabel, entityLabel } from './audit-changes';

const ALL = 'all';

function Filters() {
	const [entity, setEntity] = useQueryState('entity', parseAsString);
	const [from, setFrom] = useQueryState('from', parseAsString);
	const [to, setTo] = useQueryState('to', parseAsString);
	const [, setPage] = useQueryState('page', parseAsInteger);
	const entities = useAuditEntities().data?.data ?? [];

	const change = (set: (value: string | null) => unknown) => (value: string) => {
		set(value || null);
		setPage(null);
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Select value={entity ?? ALL} onValueChange={(value) => change(setEntity)(value === ALL ? '' : value)}>
				<SelectTrigger className="h-8 w-[160px]" aria-label="Filter by record">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={ALL}>All records</SelectItem>
					{entities.map((value) => (
						<SelectItem key={value} value={value}>{entityLabel(value)}</SelectItem>
					))}
				</SelectContent>
			</Select>
			<Input type="date" className="h-8 w-[150px]" value={from ?? ''} onChange={(e) => change(setFrom)(e.target.value)} aria-label="From date" />
			<Input type="date" className="h-8 w-[150px]" value={to ?? ''} onChange={(e) => change(setTo)(e.target.value)} aria-label="To date" />
		</div>
	);
}

const columns: ColumnDef<TAuditLog>[] = [
	{
		id: 'when',
		header: ({ column }) => <DataTableColumnHeader column={column} title="When" />,
		enableSorting: false,
		cell: ({ row }) => <span className="text-sm whitespace-nowrap">{row.original.created_at.slice(0, 16)}</span>,
	},
	{
		id: 'who',
		header: 'Who',
		enableSorting: false,
		cell: ({ row }) => (
			<div className="max-w-[200px] text-sm">
				<p className="truncate">{row.original.actor_name ?? row.original.actor_email ?? 'System'}</p>
			</div>
		),
	},
	{
		id: 'what',
		header: 'What',
		enableSorting: false,
		cell: ({ row }) => (
			<div className="text-sm">
				<p className="font-medium">{actionLabel(row.original.action)}</p>
				<p className="text-muted-foreground text-xs">{entityLabel(row.original.entity)} · {row.original.entity_id.slice(0, 8)}</p>
			</div>
		),
	},
	{
		id: 'changes',
		header: 'Changes',
		enableSorting: false,
		cell: ({ row }) => (
			<div className="max-w-[480px]">
				<AuditChanges changes={row.original.changes} />
			</div>
		),
	},
];

export function AuditLogListWrapper() {
	const [keywords] = useQueryState('keywords');
	const [entity] = useQueryState('entity', parseAsString);
	const [from] = useQueryState('from', parseAsString);
	const [to] = useQueryState('to', parseAsString);
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { data, isLoading, isError } = useAuditLogs({
		page,
		limit,
		search: keywords ?? undefined,
		entity: entity ?? undefined,
		from: from ?? undefined,
		to: to ?? undefined,
	});

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'User Management' }, { label: 'Audit log' }]}
				title="Audit log"
				description="Who changed what, and when. Without a start date, the last 30 days are shown."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				FilterComp={Filters}
				isError={isError}
				isLoading={isLoading}
			/>
		</>
	);
}
