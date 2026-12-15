'use client';

import { AuditTrail } from '@/features/audit';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Ban, Receipt as ReceiptIcon } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatCurrency } from '@/libs/currency';
import dayjs from '@/libs/dayjs';
import { cn } from '@/libs/utils';
import { PAYMENT_METHOD_LABELS, type TPayment } from '@/modules/payment/contracts';

interface PaymentColumnsProps {
	onReceipt: (payment: TPayment) => void;
	onVoid: (payment: TPayment) => void;
	canManage: boolean;
	page: number;
	limit: number;
}

export const createPaymentColumns = ({ onReceipt, onVoid, canManage, page, limit }: PaymentColumnsProps): ColumnDef<TPayment>[] => [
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
		header: ({ column }) => <DataTableColumnHeader column={column} title="Receipt" />,
		cell: ({ row }) => (
			<div>
				<p className="font-medium whitespace-nowrap">{row.original.number}</p>
				<p className="text-xs text-muted-foreground whitespace-nowrap">{dayjs(row.original.paid_on).format('DD MMM YYYY')}</p>
			</div>
		),
	},
	{
		accessorKey: 'invoice_number',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
		cell: ({ row }) => (
			<div className="max-w-[260px]">
				<p className="text-sm whitespace-nowrap">{row.original.invoice_number}</p>
				<p className="text-xs text-muted-foreground truncate">{row.original.customer_name}</p>
			</div>
		),
	},
	{
		accessorKey: 'method',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Method" />,
		cell: ({ row }) => (
			<div className="max-w-[200px]">
				<p className="text-sm">{PAYMENT_METHOD_LABELS[row.original.method]}</p>
				{row.original.reference && <p className="text-xs text-muted-foreground truncate">{row.original.reference}</p>}
			</div>
		),
	},
	{
		accessorKey: 'amount',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Amount" />,
		cell: ({ row }) => (
			<span className={cn('text-sm whitespace-nowrap', row.original.voided_at && 'text-muted-foreground line-through')}>
				{formatCurrency(row.original.amount, { currency: row.original.currency })}
			</span>
		),
	},
	{
		id: 'status',
		header: 'Status',
		cell: ({ row }) =>
			row.original.voided_at ? (
				<StatusBadge variant="cancelled" title={row.original.void_reason ?? undefined}>Void</StatusBadge>
			) : (
				<StatusBadge variant="success">Received</StatusBadge>
			),
		enableSorting: false,
	},
	{
		id: 'actions',
		header: 'Actions',
		cell: ({ row }) => (
			<div className="flex items-center space-x-1">
				<AuditTrail entity="payment" entityId={row.original.id} label={row.original.number} />
				<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => onReceipt(row.original)} title="Receipt" aria-label="Receipt">
					<ReceiptIcon className="w-4 h-4" />
				</Button>
				{canManage && !row.original.voided_at && (
					<Button
						variant="ghost"
						size="sm"
						className="h-8 w-8 p-0 text-destructive hover:text-destructive/80"
						onClick={() => onVoid(row.original)}
						title="Void"
						aria-label="Void"
					>
						<Ban className="w-4 h-4" />
					</Button>
				)}
			</div>
		),
		enableSorting: false,
	},
];
