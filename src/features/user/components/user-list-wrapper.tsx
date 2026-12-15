'use client';

import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { DataTable } from '@/components/data-table';
import { DataTableFacetedFilter } from '@/components/data-table/data-table-faceted-filter';
import { ExportButton } from '@/components/export-button';
import { createUserColumns } from './user-columns';
import { UserFormModal } from './user-form-modal';
import { PageHeader } from '@/components/page-header';
import { useUsers, useDeleteUser } from '@/features/user/hooks/use-user';
import { getUsers } from '@/features/user/apis/user.api';
import { useRoles } from '@/features/role/hooks/use-role';
import { toast } from 'sonner';
import { toastDeleteError } from '@/libs/toast';
import { format } from 'date-fns';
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
import type { TUserWithRoles } from '@/contracts';

const USER_VERIFIED_OPTIONS = [
	{ label: 'Verified', value: 'true' },
	{ label: 'Unverified', value: 'false' },
];

export function UserListWrapper() {
	const [showModal, setShowModal] = useState(false);
	const [editingUser, setEditingUser] = useState<TUserWithRoles | null>(null);
	const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
	const [deleteId, setDeleteId] = useState<string | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));
	const [verified] = useQueryState('verified');
	const [roleId] = useQueryState('role_id');

	const { data: usersData, isLoading, isError } = useUsers({
		page,
		limit,
		search: keywords ?? undefined,
		verified: (verified as 'true' | 'false') ?? undefined,
		role_id: roleId ?? undefined,
	});
	const users = usersData?.data || [];
	const total = usersData?.meta?.pagination?.total ?? 0;

	const { data: rolesData, isLoading: isLoadingRoles } = useRoles({ limit: 100 });
	const roleOptions = (rolesData?.data ?? []).map((role) => ({ label: role.name, value: role.id }));

	const deleteMutation = useDeleteUser({
		onSuccess: () => setDeleteId(null),
	});

	const handleEdit = (user: TUserWithRoles) => {
		setEditingUser(user);
		setModalMode('edit');
		setShowModal(true);
	};

	const handleCreate = () => {
		setEditingUser(null);
		setModalMode('create');
		setShowModal(true);
	};

	const handleCloseModal = () => {
		setShowModal(false);
		setEditingUser(null);
	};

	const handleDeleteConfirm = async () => {
		if (!deleteId) return;
		try {
			await deleteMutation.mutateAsync(deleteId);
			toast.success('User deleted', { description: 'The user has been deleted successfully.' });
		} catch {
			toastDeleteError('user');
		}
	};

	const columns = createUserColumns({
		onEdit: handleEdit,
		onDelete: (id) => setDeleteId(id),
		page,
		limit,
	});

	const UserFilter = () => (
		<>
			<DataTableFacetedFilter paramName="verified" title="Verified" options={USER_VERIFIED_OPTIONS} />
			{(isLoadingRoles || roleOptions.length > 0) && (
				<DataTableFacetedFilter paramName="role_id" title="Role" options={roleOptions} disabled={isLoadingRoles} />
			)}
		</>
	);

	const CreateButton = () => (
		<Button onClick={handleCreate} size="sm">
			<Plus className="w-4 h-4 mr-2" />
			Add User
		</Button>
	);

	const UserExportButton = () => (
		<ExportButton
			filename={`users-${format(new Date(), 'yyyy-MM-dd')}`}
			title="User List"
			onFetchData={async () => {
				const res = await getUsers({ page: 1, limit: 10000, search: keywords ?? undefined });
				return (res.data ?? []).map((u) => ({
					'Name': u.name ?? '-',
					'Email': u.email,
					'Roles': (u.roles as { name: string }[] | undefined)?.map((r) => r.name).join(', ') || '-',
					'Verified': (u as { email_verified_at?: string | null }).email_verified_at ? 'Yes' : 'No',
					'Created At': u.created_at,
				}));
			}}
		/>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[
					{ label: 'Dashboard', href: '/gundala-admin/d' },
					{ label: 'User Management' },
					{ label: 'User' },
				]}
				title="Users"
				description="Manage users for your application."
			/>

			<DataTable
				columns={columns}
				data={users}
				meta={{ limit, total }}
				FilterComp={UserFilter}
				CreateComp={CreateButton}
				ExportComp={UserExportButton}
				isError={isError}
				isLoading={isLoading}
			/>

			<UserFormModal isOpen={showModal} onClose={handleCloseModal} user={editingUser} mode={modalMode} />

			<AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete User</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to delete this user? This action cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleDeleteConfirm}
							disabled={deleteMutation.isPending}
							className="bg-destructive hover:bg-destructive/90"
						>
							{deleteMutation.isPending ? 'Deleting...' : 'Delete'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
