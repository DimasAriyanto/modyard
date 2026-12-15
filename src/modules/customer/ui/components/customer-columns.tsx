'use client';

import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Edit, Trash2 } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import type { TCustomer } from '@/modules/customer/contracts';

interface CustomerColumnsProps {
	onEdit: (customer: TCustomer) => void;
	onDelete: (customer: TCustomer) => void;
	canManage: boolean;
	page: number;
	limit: number;
}

export const createCustomerColumns = ({ onEdit, onDelete, canManage, page, limit }: CustomerColumnsProps): ColumnDef<TCustomer>[] => {
	const columns: ColumnDef<TCustomer>[] = [
		{
			id: 'no',
			header: 'No',
			cell: ({ row }) => <span className="text-sm text-muted-foreground">{(page - 1) * limit + row.index + 1}</span>,
			meta: { shrink: true },
			enableSorting: false,
			enableHiding: false,
		},
		{
			accessorKey: 'name',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
			cell: ({ row }) => (
				<div className="max-w-[280px]">
					<p className="font-medium truncate">{row.original.name}</p>
					<p className="text-xs text-muted-foreground truncate">{row.original.company ?? '-'}</p>
				</div>
			),
		},
		{
			accessorKey: 'email',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
			cell: ({ row }) => <span className="text-sm">{row.original.email ?? '-'}</span>,
		},
		{
			accessorKey: 'phone',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Phone" />,
			cell: ({ row }) => <span className="text-sm whitespace-nowrap">{row.original.phone ?? '-'}</span>,
		},
		{
			accessorKey: 'is_active',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
			cell: ({ row }) => <StatusBadge status={row.original.is_active ? 'active' : 'inactive'} />,
		},
	];

	if (!canManage) return columns;

	return [
		...columns,
		{
			id: 'actions',
			header: 'Actions',
			cell: ({ row }) => (
				<div className="flex items-center space-x-1">
					<Button variant="ghost" size="sm" onClick={() => onEdit(row.original)} className="h-8 w-8 p-0" title="Edit customer">
						<Edit className="w-4 h-4" />
					</Button>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => onDelete(row.original)}
						className="text-destructive hover:text-destructive/80 h-8 w-8 p-0"
						title="Delete customer"
					>
						<Trash2 className="w-4 h-4" />
					</Button>
				</div>
			),
			enableSorting: false,
		},
	];
};
