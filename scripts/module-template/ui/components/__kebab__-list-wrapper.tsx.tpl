'use client';

import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { PageHeader } from '@/components/page-header';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuthContext } from '@/contexts/auth-context';
import { toastMutationError } from '@/libs/toast';
import type { T__Pascal__ } from '@/modules/__kebab__/contracts';
import { useDelete__Pascal__, use__Pascals__ } from '@/modules/__kebab__/ui/hooks/use-__kebab__';
import { __Pascal__FormModal } from './__kebab__-form-modal';

export function __Pascal__ListWrapper() {
	// `undefined` is closed, `null` creates one
	const [editing, setEditing] = useState<T__Pascal__ | null | undefined>(undefined);
	const [deleteTarget, setDeleteTarget] = useState<T__Pascal__ | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.__kebab__.manage');

	const { data, isLoading, isError } = use__Pascals__({ page, limit, search: keywords ?? undefined });
	const remove = useDelete__Pascal__();

	const confirmDelete = async () => {
		if (!deleteTarget) return;

		try {
			await remove.mutateAsync(deleteTarget.id);
			toast.success('__Title__ deleted');
			setDeleteTarget(null);
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns: ColumnDef<T__Pascal__>[] = [
		{
			accessorKey: 'name',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
			cell: ({ row }) => (
				<div className="max-w-[360px]">
					<p className="truncate font-medium">{row.original.name}</p>
					<p className="text-muted-foreground truncate text-xs">{row.original.description ?? '-'}</p>
				</div>
			),
		},
		{
			accessorKey: 'is_active',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
			cell: ({ row }) => <StatusBadge status={row.original.is_active ? 'active' : 'inactive'} />,
		},
		{
			id: 'actions',
			header: 'Actions',
			enableSorting: false,
			cell: ({ row }) =>
				canManage && (
					<div className="flex items-center gap-1">
						<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(row.original)} title="Edit" aria-label={`Edit ${row.original.name}`}>
							<Pencil className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" onClick={() => setDeleteTarget(row.original)} title="Delete" aria-label={`Delete ${row.original.name}`}>
							<Trash2 className="size-4" />
						</Button>
					</div>
				),
		},
	];

	const Actions = () => (
		<Button onClick={() => setEditing(null)} size="sm">
			<Plus className="mr-2 size-4" />
			Add __Title__
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Business' }, { label: '__Title__' }]}
				title="__Title__"
				description="Manage __lowers__."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			{editing !== undefined && <__Pascal__FormModal record={editing} onClose={() => setEditing(undefined)} />}

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete __Title__</AlertDialogTitle>
						<AlertDialogDescription>Delete &quot;{deleteTarget?.name}&quot;? This cannot be undone.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
						<AlertDialogAction onClick={confirmDelete} disabled={remove.isPending} className="bg-destructive hover:bg-destructive/90">
							{remove.isPending ? 'Deleting...' : 'Delete'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
