'use client';

import { AuditTrail } from '@/features/audit';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Edit, Trash2 } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatCurrency } from '@/libs/currency';
import type { TProduct } from '@/modules/product/contracts';

interface ProductColumnsProps {
	onEdit: (product: TProduct) => void;
	onDelete: (product: TProduct) => void;
	canManage: boolean;
	page: number;
	limit: number;
}

export const createProductColumns = ({ onEdit, onDelete, canManage, page, limit }: ProductColumnsProps): ColumnDef<TProduct>[] => {
	const columns: ColumnDef<TProduct>[] = [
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
				<div className="flex max-w-[320px] items-center gap-3">
					{row.original.image_url ? (
						// eslint-disable-next-line @next/next/no-img-element -- uploads can live on any storage host
						<img src={row.original.image_url} alt="" className="size-9 shrink-0 rounded-md border object-cover" />
					) : (
						<span className="size-9 shrink-0 rounded-md border bg-muted" />
					)}
					<div className="min-w-0">
						<p className="font-medium truncate">{row.original.name}</p>
						<p className="text-xs text-muted-foreground truncate">{row.original.sku ?? '-'}</p>
					</div>
				</div>
			),
		},
		{
			accessorKey: 'type',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
			cell: ({ row }) => <span className="text-sm capitalize">{row.original.type}</span>,
		},
		{
			accessorKey: 'category',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Category" />,
			cell: ({ row }) => <span className="text-sm">{row.original.category?.name ?? 'Uncategorized'}</span>,
		},
		{
			accessorKey: 'show_on_website',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Website" />,
			cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.show_on_website ? 'Shown' : '-'}</span>,
		},
		{
			accessorKey: 'price',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Price" />,
			cell: ({ row }) => (
				<span className="text-sm whitespace-nowrap">
					{formatCurrency(row.original.price)}
					{row.original.unit && <span className="text-muted-foreground"> / {row.original.unit}</span>}
				</span>
			),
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
					<AuditTrail entity="product" entityId={row.original.id} label={row.original.name} />
					<Button variant="ghost" size="sm" onClick={() => onEdit(row.original)} className="h-8 w-8 p-0" title="Edit product">
						<Edit className="w-4 h-4" />
					</Button>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => onDelete(row.original)}
						className="text-destructive hover:text-destructive/80 h-8 w-8 p-0"
						title="Delete product"
					>
						<Trash2 className="w-4 h-4" />
					</Button>
				</div>
			),
			enableSorting: false,
		},
	];
};
