'use client';

import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { FolderCog, Plus } from 'lucide-react';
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
import { useProducts, useDeleteProduct } from '@/modules/product/ui/hooks/use-product';
import { useAuthContext } from '@/contexts/auth-context';
import { toastDeleteError } from '@/libs/toast';
import type { TProduct, TProductType } from '@/modules/product/contracts';
import { createProductColumns } from './product-columns';
import { ProductFormModal } from './product-form-modal';
import { ManageProductCategoriesDialog } from './manage-product-categories-dialog';

interface ProductListWrapperProps {
	/** Shows and creates this type only */
	type?: TProductType;
	/** What the screen is called in the app that shows it */
	title?: string;
	description?: string;
}

export function ProductListWrapper({ type, title = 'Product', description = 'Manage products and services you sell.' }: ProductListWrapperProps) {
	const noun = type === 'service' ? 'Service' : 'Product';
	const [showModal, setShowModal] = useState(false);
	const [editing, setEditing] = useState<TProduct | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<TProduct | null>(null);
	const [showCategories, setShowCategories] = useState(false);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.product.manage');

	const { data, isLoading, isError } = useProducts({ page, limit, search: keywords ?? undefined, type });
	const deleteMutation = useDeleteProduct({ onSuccess: () => setDeleteTarget(null) });

	const openModal = (product: TProduct | null) => {
		setEditing(product);
		setShowModal(true);
	};

	const handleDeleteConfirm = async () => {
		if (!deleteTarget) return;
		try {
			await deleteMutation.mutateAsync(deleteTarget.id);
			toast.success(`${noun} deleted`);
		} catch {
			toastDeleteError(noun.toLowerCase());
		}
	};

	const columns = createProductColumns({ onEdit: openModal, onDelete: setDeleteTarget, canManage, page, limit });

	const Actions = () => (
		<div className="flex items-center gap-2">
			<Button variant="outline" size="sm" onClick={() => setShowCategories(true)}>
				<FolderCog className="w-4 h-4 mr-2" />
				Categories
			</Button>
			<Button onClick={() => openModal(null)} size="sm">
				<Plus className="w-4 h-4 mr-2" />
				Add {noun}
			</Button>
		</div>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: title }]}
				title={title}
				description={description}
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<ProductFormModal isOpen={showModal} onClose={() => setShowModal(false)} product={editing} fixedType={type} />
			<ManageProductCategoriesDialog isOpen={showCategories} onClose={() => setShowCategories(false)} />

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete {noun}</AlertDialogTitle>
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
