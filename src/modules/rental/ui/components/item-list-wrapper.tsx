'use client';

import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { Edit, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { Switch } from '@/components/ui/switch';
import { useAuthContext } from '@/contexts/auth-context';
import { formatCurrency } from '@/libs/currency';
import { getAppCurrency } from '@/libs/dayjs';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { CompanyScopeSwitch } from '@/modules/company/ui/public';
import { unitRequestSchema, type TUnit } from '@/modules/rental/contracts';
import { useDeleteUnit, useProductOptions, useSaveUnit, useUnits } from '@/modules/rental/ui/hooks/use-rental';

/** The products that are rented out, with their daily rate and stock */
export function ItemListWrapper() {
	/** `'new'` opens an empty form */
	const [editing, setEditing] = useState<TUnit | 'new' | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));
	const { data, isLoading, isError } = useUnits();
	const deleteMutation = useDeleteUnit();

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.rental.manage');

	const units = data?.data ?? [];
	const found = units.filter((unit) => unit.name.toLowerCase().includes((keywords ?? '').toLowerCase()));

	const handleDelete = async (id: string) => {
		try {
			await deleteMutation.mutateAsync(id);
			toast.success('Item deleted');
		} catch (err) {
			toastMutationError(err);
		}
	};

	const columns: Parameters<typeof DataTable<TUnit, unknown>>[0]['columns'] = [
		{
			accessorKey: 'name',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Item" />,
			cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
		},
		{
			accessorKey: 'daily_rate',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Rate per day" />,
			cell: ({ row }) => formatCurrency(row.original.daily_rate, { currency: getAppCurrency() }),
		},
		{
			accessorKey: 'quantity',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Stock" />,
		},
		{
			accessorKey: 'is_active',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
			cell: ({ row }) => <StatusBadge status={row.original.is_active ? 'active' : 'inactive'} />,
		},
		...(canManage
			? [
					{
						id: 'actions',
						header: 'Actions',
						enableSorting: false,
						cell: ({ row }: { row: { original: TUnit } }) => (
							<div className="flex items-center gap-1">
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(row.original)} aria-label={`Edit ${row.original.name}`}>
									<Edit className="size-4" />
								</Button>
								<ConfirmDialog
									trigger={
										<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" aria-label={`Delete ${row.original.name}`}>
											<Trash2 className="size-4" />
										</Button>
									}
									title="Delete item"
									description={`Delete "${row.original.name}"? The product stays. An item with rentals can only be deactivated.`}
									confirmLabel="Delete"
									onConfirm={() => handleDelete(row.original.id)}
								/>
							</div>
						),
					},
				]
			: []),
	];

	const Actions = () => (
		<Button size="sm" onClick={() => setEditing('new')}>
			<Plus className="size-4 mr-1.5" />
			Add item
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: 'Items' }]}
				title="Items"
				description="What you rent out. Use one item with a stock count for identical ones."
			/>

			<DataTable
				columns={columns}
				data={found.slice((page - 1) * limit, page * limit)}
				meta={{ limit, total: found.length }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
				<DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>{editing === 'new' ? 'Add item' : 'Edit item'}</DialogTitle>
						<DialogDescription>A rental item is a product with a daily rate and a stock count.</DialogDescription>
					</DialogHeader>
					{editing && (
						<ItemForm
							unit={editing === 'new' ? null : editing}
							takenProductIds={units.flatMap((unit) => (unit.product_id ? [unit.product_id] : []))}
							onClose={() => setEditing(null)}
						/>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}

// Radix Select does not allow an empty string as an item value
const NEW_PRODUCT = 'new';

function ItemForm({ unit, takenProductIds, onClose }: { unit: TUnit | null; takenProductIds: string[]; onClose: () => void }) {
	const [productId, setProductId] = useState(unit?.product_id ?? NEW_PRODUCT);
	// An item whose product was deleted starts with the name it had
	const [name, setName] = useState(unit && !unit.product_id ? unit.name : '');
	const products = useProductOptions().data?.data ?? [];
	const productChoices = products.filter((product) => product.id === unit?.product_id || !takenProductIds.includes(product.id));
	const isNewProduct = productId === NEW_PRODUCT;
	const [description, setDescription] = useState(unit?.description ?? '');
	const [dailyRate, setDailyRate] = useState<number | null>(unit?.daily_rate ?? null);
	const [quantity, setQuantity] = useState<number | null>(unit?.quantity ?? 1);
	const [isActive, setIsActive] = useState(unit?.is_active ?? true);
	const [companyId, setCompanyId] = useState<string | null>(unit?.company_id ?? null);
	const [error, setError] = useState('');
	const saveMutation = useSaveUnit({ onSuccess: onClose });
	const isLoading = saveMutation.isPending;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = unitRequestSchema.safeParse({
			product_id: isNewProduct ? null : productId,
			name: isNewProduct ? name : undefined,
			description, daily_rate: dailyRate ?? 0, quantity: quantity ?? 0, is_active: isActive, company_id: companyId });
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			await saveMutation.mutateAsync({ id: unit?.id ?? null, data: parsed.data });
			toast.success(unit ? 'Item updated' : 'Item added');
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="grid gap-4">
			<div className="grid gap-2">
				<Label htmlFor="unit_product">Product</Label>
				<Select value={productId} onValueChange={(value) => { if (value) setProductId(value); setError(''); }} disabled={isLoading}>
					<SelectTrigger id="unit_product">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={NEW_PRODUCT}>New product</SelectItem>
						{productChoices.map((product) => (
							<SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			{isNewProduct && (
				<div className="grid gap-2">
					<Label htmlFor="unit_name">Name</Label>
					<Input id="unit_name" placeholder="e.g. Deluxe Room, Avanza B 1234, Tent 4P" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} disabled={isLoading} />
				</div>
			)}
			<div className="grid gap-2">
				<Label htmlFor="unit_description">Description</Label>
				<Input id="unit_description" value={description} onChange={(e) => setDescription(e.target.value)} disabled={isLoading} />
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="grid gap-2">
					<Label htmlFor="unit_rate">Rate per day ({getAppCurrency()})</Label>
					<NumberInput id="unit_rate" allowEmpty decimal hideControls min={0} value={dailyRate} onChange={(value) => { setDailyRate(value); setError(''); }} disabled={isLoading} />
				</div>
				<div className="grid gap-2">
					<Label htmlFor="unit_quantity">Stock</Label>
					<NumberInput id="unit_quantity" allowEmpty hideControls min={1} value={quantity} onChange={(value) => { setQuantity(value); setError(''); }} disabled={isLoading} />
				</div>
			</div>
			<label className="flex items-center gap-2 text-sm">
				<Switch checked={isActive} onCheckedChange={setIsActive} disabled={isLoading} />
				Active
			</label>
			<CompanyScopeSwitch value={companyId} onChange={setCompanyId} disabled={isLoading} />
			{error && <p className="text-sm text-destructive">{error}</p>}
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
					Cancel
				</Button>
				<Button type="submit" disabled={isLoading}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					Save item
				</Button>
			</DialogFooter>
		</form>
	);
}
