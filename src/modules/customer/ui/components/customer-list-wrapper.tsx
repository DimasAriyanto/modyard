'use client';

import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table';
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
import { useCustomers, useDeleteCustomer } from '@/modules/customer/ui/hooks/use-customer';
import { useAuthContext } from '@/contexts/auth-context';
import { toastMutationError } from '@/libs/toast';
import type { TCustomer } from '@/modules/customer/contracts';
import { createCustomerColumns } from './customer-columns';
import { CustomerFormModal } from './customer-form-modal';

export function CustomerListWrapper() {
	const [showModal, setShowModal] = useState(false);
	const [editing, setEditing] = useState<TCustomer | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<TCustomer | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.customer.manage');

	const { data, isLoading, isError } = useCustomers({ page, limit, search: keywords ?? undefined });
	const deleteMutation = useDeleteCustomer({ onSuccess: () => setDeleteTarget(null) });

	const openModal = (customer: TCustomer | null) => {
		setEditing(customer);
		setShowModal(true);
	};

	const handleDeleteConfirm = async () => {
		if (!deleteTarget) return;
		try {
			await deleteMutation.mutateAsync(deleteTarget.id);
			toast.success('Customer deleted');
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns = createCustomerColumns({ onEdit: openModal, onDelete: setDeleteTarget, canManage, page, limit });

	const Actions = () => (
		<div className="flex items-center gap-2">
			<Button onClick={() => openModal(null)} size="sm">
				<Plus className="w-4 h-4 mr-2" />
				Add Customer
			</Button>
		</div>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[
					{ label: 'Dashboard', href: '/gundala-admin/d' },
					{ label: 'Business' },
					{ label: 'Customer' },
				]}
				title="Customer"
				description="Manage customer contacts and details."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<CustomerFormModal isOpen={showModal} onClose={() => setShowModal(false)} customer={editing} />

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete Customer</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to delete &quot;{deleteTarget?.name}&quot;? This action cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
						<AlertDialogAction onClick={handleDeleteConfirm} disabled={deleteMutation.isPending} className="bg-destructive hover:bg-destructive/90">
							{deleteMutation.isPending ? 'Deleting...' : 'Delete'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
