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
import type { TTax } from '@/modules/tax/contracts';
import { useDeleteTax, useTaxes } from '@/modules/tax/ui/hooks/use-tax';
import { TaxFormModal } from './tax-form-modal';

export function TaxListWrapper() {
	// `undefined` is closed, `null` creates one
	const [editing, setEditing] = useState<TTax | null | undefined>(undefined);
	const [deleteTarget, setDeleteTarget] = useState<TTax | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.tax.manage');

	const { data, isLoading, isError } = useTaxes({ page, limit, search: keywords ?? undefined });
	const remove = useDeleteTax();

	const confirmDelete = async () => {
		if (!deleteTarget) return;

		try {
			await remove.mutateAsync(deleteTarget.id);
			toast.success('Tax deleted');
			setDeleteTarget(null);
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns: ColumnDef<TTax>[] = [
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
			accessorKey: 'rate',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Rate" />,
			cell: ({ row }) => (
				<span className="text-sm">
					{row.original.rate}%{row.original.is_default && <span className="text-muted-foreground"> · default</span>}
				</span>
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
			Add Tax
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Business' }, { label: 'Tax' }]}
				title="Tax"
				description="Manage taxes."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			{editing !== undefined && <TaxFormModal record={editing} onClose={() => setEditing(undefined)} />}

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete Tax</AlertDialogTitle>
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
