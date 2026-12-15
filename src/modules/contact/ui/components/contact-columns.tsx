'use client';

import { AuditTrail } from '@/features/audit';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Edit, Trash2 } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import type { TContact } from '@/modules/contact/contracts';

interface ContactColumnsProps {
	onEdit: (contact: TContact) => void;
	onDelete: (contact: TContact) => void;
	canManage: boolean;
	page: number;
	limit: number;
}

export const createContactColumns = ({ onEdit, onDelete, canManage, page, limit }: ContactColumnsProps): ColumnDef<TContact>[] => {
	const columns: ColumnDef<TContact>[] = [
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
			id: 'roles',
			header: 'Type',
			cell: ({ row }) => (
				<div className="flex gap-1">
					{row.original.is_customer && <Badge variant="outline">Customer</Badge>}
					{row.original.is_supplier && <Badge variant="outline">Supplier</Badge>}
				</div>
			),
			enableSorting: false,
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
					<AuditTrail entity="contact" entityId={row.original.id} label={row.original.name} />
					<Button variant="ghost" size="sm" onClick={() => onEdit(row.original)} className="h-8 w-8 p-0" title="Edit contact">
						<Edit className="w-4 h-4" />
					</Button>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => onDelete(row.original)}
						className="text-destructive hover:text-destructive/80 h-8 w-8 p-0"
						title="Delete contact"
					>
						<Trash2 className="w-4 h-4" />
					</Button>
				</div>
			),
			enableSorting: false,
		},
	];
};
