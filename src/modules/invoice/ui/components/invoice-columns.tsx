'use client';

import { AuditTrail } from '@/features/audit';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Ban, CircleCheck, Edit, Eye, Send, Trash2, Undo2, Wallet, type LucideIcon } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/libs/currency';
import dayjs from '@/libs/dayjs';
import { cn } from '@/libs/utils';
import type { TInvoice, TInvoiceAction, TInvoiceStatus } from '@/modules/invoice/contracts';
import { InvoiceStatus } from './invoice-status';

export type TRowAction = TInvoiceAction | 'view' | 'edit' | 'delete' | 'record';

const ROW_ACTIONS: Record<TRowAction, { label: string; icon: LucideIcon; destructive?: boolean }> = {
	view: { label: 'View', icon: Eye },
	edit: { label: 'Edit', icon: Edit },
	issue: { label: 'Issue', icon: Send },
	pay: { label: 'Mark as paid', icon: CircleCheck },
	record: { label: 'Record payment', icon: Wallet },
	unpay: { label: 'Mark as unpaid', icon: Undo2 },
	void: { label: 'Void', icon: Ban, destructive: true },
	delete: { label: 'Delete', icon: Trash2, destructive: true },
};

const MANAGE_ACTIONS: Record<TInvoiceStatus, TRowAction[]> = {
	draft: ['edit', 'issue', 'delete'],
	issued: ['pay', 'void'],
	paid: ['unpay'],
	void: [],
};

function rowActions(invoice: TInvoice, { canManage, can }: { canManage: boolean; can: (permission: string) => boolean }) {
	let actions = canManage ? MANAGE_ACTIONS[invoice.status] : [];

	// With payments recorded elsewhere, status follows them: no "mark as paid" by hand
	if (invoice.paid_amount !== null) {
		actions = actions.filter((action) => !(action === 'pay' && invoice.total > 0));
		if (invoice.paid_amount > 0) actions = actions.filter((action) => action !== 'unpay' && action !== 'void');
	}
	const record: TRowAction[] = invoice.record_payment && can(invoice.record_payment.permission) ? ['record'] : [];

	return ['view' as const, ...record, ...actions];
}

interface InvoiceColumnsProps {
	onAction: (action: TRowAction, invoice: TInvoice) => void;
	canManage: boolean;
	can: (permission: string) => boolean;
	page: number;
	limit: number;
}

const date = (value: string | null) => (value ? dayjs(value).format('DD MMM YYYY') : '-');

export const createInvoiceColumns = ({ onAction, canManage, can, page, limit }: InvoiceColumnsProps): ColumnDef<TInvoice>[] => [
	{
		id: 'no',
		header: 'No',
		cell: ({ row }) => <span className="text-sm text-muted-foreground">{(page - 1) * limit + row.index + 1}</span>,
		meta: { shrink: true },
		enableSorting: false,
		enableHiding: false,
	},
	{
		accessorKey: 'number',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
		cell: ({ row }) => (
			<div className="max-w-[260px]">
				<p className="font-medium whitespace-nowrap">{row.original.number ?? 'Draft'}</p>
				<p className="text-xs text-muted-foreground truncate">{row.original.customer_name}</p>
			</div>
		),
	},
	{
		accessorKey: 'issue_date',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
		cell: ({ row }) => <span className="text-sm whitespace-nowrap">{date(row.original.issue_date)}</span>,
	},
	{
		accessorKey: 'due_date',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Due" />,
		cell: ({ row }) => <span className="text-sm whitespace-nowrap">{date(row.original.due_date)}</span>,
	},
	{
		accessorKey: 'total',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Total" />,
		cell: ({ row }) => (
			<span className="text-sm whitespace-nowrap">{formatCurrency(row.original.total, { currency: row.original.currency })}</span>
		),
	},
	{
		accessorKey: 'status',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
		cell: ({ row }) => <InvoiceStatus invoice={row.original} />,
	},
	{
		id: 'actions',
		header: 'Actions',
		cell: ({ row }) => (
			<div className="flex items-center space-x-1">
				<AuditTrail entity="invoice" entityId={row.original.id} label={row.original.number ?? 'Draft invoice'} />
				{rowActions(row.original, { canManage, can }).map((action) => {
					const { label, icon: ActionIcon, destructive } = ROW_ACTIONS[action];
					return (
						<Button
							key={action}
							variant="ghost"
							size="sm"
							onClick={() => onAction(action, row.original)}
							className={cn('h-8 w-8 p-0', destructive && 'text-destructive hover:text-destructive/80')}
							title={label}
							aria-label={label}
						>
							<ActionIcon className="w-4 h-4" />
						</Button>
					);
				})}
			</div>
		),
		enableSorting: false,
	},
];
