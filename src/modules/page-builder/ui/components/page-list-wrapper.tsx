'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseAsInteger, useQueryState } from 'nuqs';
import { Info, LayoutTemplate, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { useAuthContext } from '@/contexts/auth-context';
import { toastDeleteError, toastMutationError } from '@/libs/toast';
import type { TPageEntry } from '@/modules/page-builder/contracts';
import { useDeletePage, usePages, useUnpublishPage } from '@/modules/page-builder/ui/hooks/use-page';
import { createPageColumns } from './page-columns';
import { PageFormModal } from './page-form-modal';
import { PageTemplateDialog } from './editor/template-dialog';
import { SitePackageDialog } from './site-package-dialog';

export function PageListWrapper() {
	const router = useRouter();
	const [showModal, setShowModal] = useState(false);
	const [editing, setEditing] = useState<TPageEntry | null>(null);
	// A new page starts in the gallery of templates; what is picked there goes to the form that names it
	const [choosing, setChoosing] = useState(false);
	const [template, setTemplate] = useState<string | null>(null);
	const [packaging, setPackaging] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<TPageEntry | null>(null);
	// The dashboard links here with `?new=1` to start a new entry
	const [createRequested, setCreateRequested] = useQueryState('new');
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.page.manage');
	// A package makes pages, a menu and a form, so it takes the right to manage all three
	const canPackage = role === 'admin' || ['menu.page.manage', 'menu.navigation.manage', 'menu.form.manage'].every((key) => (permissions ?? []).includes(key));

	const { data, isLoading, isError } = usePages('page', { page, limit, search: keywords ?? undefined });
	const deleteMutation = useDeletePage('page');
	const unpublishMutation = useUnpublishPage('page');

	// Home pages sort first, so the first page of an unfiltered list tells whether there is one
	const pages = data?.data ?? [];
	const hasNoHome = !isLoading && !isError && !keywords && page === 1 && !pages.some((item) => item.translations.some((version) => version.is_home && version.status === 'published'));

	const openModal = (item: TPageEntry | null) => {
		setEditing(item);
		if (item) setShowModal(true);
		else setChoosing(true);
	};

	const handleUnpublish = async (item: TPageEntry) => {
		try {
			await unpublishMutation.mutateAsync(item.id);
			toast.success('Page unpublished');
		} catch (error) {
			toastMutationError(error);
		}
	};

	const handleDeleteConfirm = async () => {
		if (!deleteTarget) return;
		try {
			await deleteMutation.mutateAsync(deleteTarget.id);
			toast.success('Page deleted');
			setDeleteTarget(null);
		} catch {
			toastDeleteError('page');
		}
	};

	const columns = createPageColumns({ onSettings: openModal, onUnpublish: handleUnpublish, onDelete: setDeleteTarget, canManage, page, limit });

	const Actions = () => (
		<div className="flex items-center gap-2">
			{canPackage && (
				<Button onClick={() => setPackaging(true)} size="sm" variant="outline">
					<LayoutTemplate className="w-4 h-4 mr-2" />
					Site package
				</Button>
			)}
			<Button onClick={() => openModal(null)} size="sm">
				<Plus className="w-4 h-4 mr-2" />
				Add Page
			</Button>
		</div>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[
					{ label: 'Dashboard', href: '/gundala-admin/d' },
					{ label: 'Website' },
					{ label: 'Pages' },
				]}
				title="Pages"
				description="Build the pages of your public website."
			/>

			{hasNoHome && (
				<Alert className="mb-4">
					<Info />
					<AlertDescription>
						No home page is published, so visiting the site opens the admin area. Publish a page with &quot;Home page&quot; turned on.
					</AlertDescription>
				</Alert>
			)}

			<DataTable
				columns={columns}
				data={pages}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<SitePackageDialog open={packaging} onClose={() => setPackaging(false)} />

			<PageTemplateDialog
				open={choosing || (canManage && !!createRequested && !showModal)}
				onPick={(id) => {
					setEditing(null);
					setTemplate(id);
					setShowModal(true);
				}}
				onClose={() => {
					setChoosing(false);
					setCreateRequested(null);
				}}
			/>

			<PageFormModal
				isOpen={showModal}
				onClose={() => setShowModal(false)}
				page={editing}
				templateId={template}
				onCreated={(created) => router.push(`/gundala-admin/d/page-builder/${created.id}`)}
			/>

			<AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete Page</AlertDialogTitle>
						<AlertDialogDescription>
							Delete the {deleteTarget?.locale.toUpperCase()} version &quot;{deleteTarget?.title}&quot; and what was published of it? Other languages stay. This action cannot be undone.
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
