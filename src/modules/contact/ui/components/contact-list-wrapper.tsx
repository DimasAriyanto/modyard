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
import { useContacts, useDeleteContact } from '@/modules/contact/ui/hooks/use-contact';
import { useAuthContext } from '@/contexts/auth-context';
import { toastMutationError } from '@/libs/toast';
import type { TContact } from '@/modules/contact/contracts';
import { createContactColumns } from './contact-columns';
import { ContactFormModal } from './contact-form-modal';

export function ContactListWrapper() {
	const [showModal, setShowModal] = useState(false);
	const [editing, setEditing] = useState<TContact | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<TContact | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.contact.manage');

	const { data, isLoading, isError } = useContacts({ page, limit, search: keywords ?? undefined });
	const deleteMutation = useDeleteContact({ onSuccess: () => setDeleteTarget(null) });

	const openModal = (contact: TContact | null) => {
		setEditing(contact);
		setShowModal(true);
	};

	const handleDeleteConfirm = async () => {
		if (!deleteTarget) return;
		try {
			await deleteMutation.mutateAsync(deleteTarget.id);
			toast.success('Contact deleted');
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns = createContactColumns({ onEdit: openModal, onDelete: setDeleteTarget, canManage, page, limit });

	const Actions = () => (
		<div className="flex items-center gap-2">
			<Button onClick={() => openModal(null)} size="sm">
				<Plus className="w-4 h-4 mr-2" />
				Add Contact
			</Button>
		</div>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[
					{ label: 'Dashboard', href: '/gundala-admin/d' },
					{ label: 'Business' },
					{ label: 'Contact' },
				]}
				title="Contact"
				description="Manage contact contacts and details."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<ContactFormModal isOpen={showModal} onClose={() => setShowModal(false)} contact={editing} />

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete Contact</AlertDialogTitle>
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
