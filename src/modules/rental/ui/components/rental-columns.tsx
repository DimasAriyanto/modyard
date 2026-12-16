'use client';

import type { ReactNode } from 'react';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { formatCurrency } from '@/libs/currency';
import dayjs from '@/libs/dayjs';
import type { TRental } from '@/modules/rental/contracts';
import { RentalStatus } from './rental-status';

interface RentalColumnsProps {
	renderActions: (rental: TRental) => ReactNode;
	page: number;
	limit: number;
}

const date = (value: string) => dayjs(value).format('DD MMM YYYY');

export const createRentalColumns = ({ renderActions, page, limit }: RentalColumnsProps): ColumnDef<TRental>[] => [
	{
		id: 'no',
		header: 'No',
		cell: ({ row }) => <span className="text-sm text-muted-foreground">{(page - 1) * limit + row.index + 1}</span>,
		meta: { shrink: true },
		enableSorting: false,
		enableHiding: false,
	},
	{
		accessorKey: 'unit_name',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Item" />,
		cell: ({ row }) => (
			<div className="max-w-[240px]">
				<p className="font-medium truncate">
					{row.original.quantity > 1 && `${row.original.quantity} × `}
					{row.original.unit_name}
				</p>
				<p className="text-xs text-muted-foreground truncate">{row.original.customer_name}</p>
			</div>
		),
	},
	{
		accessorKey: 'start_date',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Period" />,
		cell: ({ row }) => (
			<div className="whitespace-nowrap">
				<p className="text-sm">{date(row.original.start_date)} – {date(row.original.end_date)}</p>
				<p className="text-xs text-muted-foreground">
					{row.original.days} {row.original.days === 1 ? 'day' : 'days'}
					{row.original.late_days > 0 && <span className="text-destructive"> · {row.original.late_days} late</span>}
				</p>
			</div>
		),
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
		cell: ({ row }) => <RentalStatus rental={row.original} />,
	},
	{
		id: 'actions',
		header: 'Actions',
		cell: ({ row }) => renderActions(row.original),
		enableSorting: false,
	},
];
