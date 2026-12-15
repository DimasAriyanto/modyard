'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseAsInteger, parseAsStringLiteral, useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table';
import { PageHeader } from '@/components/page-header';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
import { toastMutationError } from '@/libs/toast';
import { INVOICE_STATUSES, type TInvoice, type TInvoiceAction } from '@/modules/invoice/contracts';
import { useDeleteInvoice, useInvoiceAction, useInvoices } from '@/modules/invoice/ui/hooks/use-invoice';
import { createInvoiceColumns, type TRowAction } from './invoice-columns';
import { InvoiceFormModal } from './invoice-form-modal';
import { InvoiceViewDialog } from './invoice-view-dialog';

type TConfirmAction = TInvoiceAction | 'delete';

const CONFIRMATIONS: Record<TConfirmAction, { title: string; description: string; done: string; destructive?: boolean }> = {
	issue: { title: 'Issue invoice', description: 'A number is assigned and the invoice can no longer be edited or deleted.', done: 'Invoice issued' },
	pay: { title: 'Mark as paid', description: 'Record this invoice as fully paid.', done: 'Invoice marked as paid' },
	unpay: { title: 'Mark as unpaid', description: 'Return this invoice to issued.', done: 'Invoice marked as unpaid' },
	void: { title: 'Void invoice', description: 'The invoice keeps its number but is cancelled. This cannot be undone.', done: 'Invoice voided', destructive: true },
	delete: { title: 'Delete draft', description: 'This draft will be removed permanently.', done: 'Draft deleted', destructive: true },
};

const statusParser = parseAsStringLiteral(INVOICE_STATUSES);
const ALL = 'all';

function StatusFilter() {
	const [status, setStatus] = useQueryState('status', statusParser);
	const [, setPage] = useQueryState('page', parseAsInteger);

	return (
		<Select
			value={status ?? ALL}
			onValueChange={(value) => {
				setStatus(INVOICE_STATUSES.find((candidate) => candidate === value) ?? null);
				setPage(null);
			}}
		>
			<SelectTrigger className="h-8 w-[140px]" aria-label="Filter by status">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value={ALL}>All statuses</SelectItem>
				{INVOICE_STATUSES.map((value) => (
					<SelectItem key={value} value={value} className="capitalize">{value}</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

export function InvoiceListWrapper() {
	const [form, setForm] = useState<{ isOpen: boolean; invoiceId: string | null }>({ isOpen: false, invoiceId: null });
	const [viewId, setViewId] = useState<string | null>(null);
	const [confirm, setConfirm] = useState<{ action: TConfirmAction; invoice: TInvoice } | null>(null);
	const [keywords] = useQueryState('keywords');
	const [status] = useQueryState('status', statusParser);
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const can = (permission: string) => role === 'admin' || (permissions ?? []).includes(permission);
	const canManage = can('menu.invoice.manage');
	const router = useRouter();

	const { data, isLoading, isError } = useInvoices({ page, limit, search: keywords ?? undefined, status: status ?? undefined });
	const closeConfirm = () => setConfirm(null);
	const actionMutation = useInvoiceAction({ onSuccess: closeConfirm });
	const deleteMutation = useDeleteInvoice({ onSuccess: closeConfirm });
	const isPending = actionMutation.isPending || deleteMutation.isPending;

	const handleRowAction = (action: TRowAction, invoice: TInvoice) => {
		if (action === 'view') setViewId(invoice.id);
		else if (action === 'edit') setForm({ isOpen: true, invoiceId: invoice.id });
		else if (action === 'record') {
			if (invoice.record_payment) router.push(invoice.record_payment.url);
		}
		else setConfirm({ action, invoice });
	};

	const handleConfirm = async () => {
		if (!confirm) return;
		const { action, invoice } = confirm;
		try {
			if (action === 'delete') await deleteMutation.mutateAsync(invoice.id);
			else await actionMutation.mutateAsync({ id: invoice.id, action });
			toast.success(CONFIRMATIONS[action].done);
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns = createInvoiceColumns({ onAction: handleRowAction, canManage, can, page, limit });
	const confirmation = confirm ? CONFIRMATIONS[confirm.action] : null;

	const CreateButton = () => (
		<Button onClick={() => setForm({ isOpen: true, invoiceId: null })} size="sm">
			<Plus className="w-4 h-4 mr-2" />
			Create Invoice
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Business' }, { label: 'Invoice' }]}
				title="Invoice"
				description="Create, issue and track customer invoices."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				FilterComp={StatusFilter}
				CreateComp={canManage ? CreateButton : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<InvoiceFormModal isOpen={form.isOpen} invoiceId={form.invoiceId} onClose={() => setForm((current) => ({ ...current, isOpen: false }))} />
			<InvoiceViewDialog invoiceId={viewId} onClose={() => setViewId(null)} />

			<AlertDialog open={!!confirm} onOpenChange={(open) => !open && closeConfirm()}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
						<AlertDialogDescription>
							{confirm?.invoice.number ?? 'Draft'} — {confirm?.invoice.customer_name}. {confirmation?.description}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={(e) => { e.preventDefault(); handleConfirm(); }}
							disabled={isPending}
							className={confirmation?.destructive ? 'bg-destructive hover:bg-destructive/90' : undefined}
						>
							{isPending ? 'Processing...' : confirmation?.title}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
