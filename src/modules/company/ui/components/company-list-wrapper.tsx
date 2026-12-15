'use client';

import { AuditTrail } from '@/features/audit';
import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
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
import type { TCompany } from '@/modules/company/contracts';
import { useDeleteCompany, useCompanies } from '@/modules/company/ui/hooks/use-company';
import { CompanyFormModal } from './company-form-modal';
import { CompanyUsersDialog } from './company-users-dialog';

export function CompanyListWrapper() {
	// `undefined` is closed, `null` creates one
	const [editing, setEditing] = useState<TCompany | null | undefined>(undefined);
	const [deleteTarget, setDeleteTarget] = useState<TCompany | null>(null);
	const [usersOf, setUsersOf] = useState<TCompany | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.company.manage');

	const { data, isLoading, isError } = useCompanies({ page, limit, search: keywords ?? undefined });
	const remove = useDeleteCompany();

	const confirmDelete = async () => {
		if (!deleteTarget) return;

		try {
			await remove.mutateAsync(deleteTarget.id);
			toast.success('Company deleted');
			setDeleteTarget(null);
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns: ColumnDef<TCompany>[] = [
		{
			accessorKey: 'code',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Code" />,
			cell: ({ row }) => <span className="font-mono text-sm">{row.original.code}</span>,
		},
		{
			accessorKey: 'name',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
			cell: ({ row }) => (
				<div className="max-w-[320px]">
					<p className="truncate font-medium">{row.original.name}</p>
					<p className="text-muted-foreground truncate text-xs">{row.original.parent_name ? `Branch of ${row.original.parent_name}` : (row.original.legal_name ?? '-')}</p>
				</div>
			),
		},
		{
			id: 'tax',
			header: 'Tax ID',
			enableSorting: false,
			cell: ({ row }) => (
				<div className="text-sm">
					<p>{row.original.effective.tax_id ?? '-'}</p>
					{row.original.effective.is_taxable && <p className="text-muted-foreground text-xs">VAT registered</p>}
				</div>
			),
		},
		{
			id: 'currency',
			header: 'Currency',
			enableSorting: false,
			cell: ({ row }) => <span className="text-sm">{row.original.effective.currency}</span>,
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
					<AuditTrail entity="company" entityId={row.original.id} label={row.original.name} />
						<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setUsersOf(row.original)} title="Users" aria-label={`Users of ${row.original.name}`}>
							<Users className="size-4" />
						</Button>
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
			Add Company
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Business' }, { label: 'Company' }]}
				title="Company"
				description="Manage your companies and their branches."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			{editing !== undefined && <CompanyFormModal record={editing} onClose={() => setEditing(undefined)} />}
			{usersOf && <CompanyUsersDialog company={usersOf} onClose={() => setUsersOf(null)} />}

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete Company</AlertDialogTitle>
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
