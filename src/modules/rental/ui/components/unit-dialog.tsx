'use client';

import { CompanyScopeSwitch } from '@/modules/company/ui/public';
import { useState } from 'react';
import { Edit, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatCurrency } from '@/libs/currency';
import { getAppCurrency } from '@/libs/dayjs';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { unitRequestSchema, type TUnit } from '@/modules/rental/contracts';
import { useDeleteUnit, useSaveUnit, useUnits } from '@/modules/rental/ui/hooks/use-rental';

export function UnitDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>Units</DialogTitle>
					<DialogDescription>What you rent out. Use one unit with a stock count for identical items.</DialogDescription>
				</DialogHeader>
				<UnitManager />
			</DialogContent>
		</Dialog>
	);
}

function UnitManager() {
	/** `'new'` opens an empty form */
	const [editing, setEditing] = useState<TUnit | 'new' | null>(null);
	const { data, isLoading, isError } = useUnits();
	const deleteMutation = useDeleteUnit();
	const units = data?.data ?? [];

	const handleDelete = async (id: string) => {
		try {
			await deleteMutation.mutateAsync(id);
			toast.success('Unit deleted');
		} catch (err) {
			toastMutationError(err);
		}
	};

	if (editing) {
		return <UnitForm unit={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />;
	}

	return (
		<div className="grid gap-3">
			{isLoading ? (
				<Skeleton className="h-24 w-full" />
			) : isError ? (
				<p className="text-sm text-destructive">Failed to load units.</p>
			) : units.length === 0 ? (
				<p className="text-sm text-muted-foreground">No units yet.</p>
			) : (
				<div className="divide-y rounded-md border">
					{units.map((unit) => (
						<div key={unit.id} className="flex items-center justify-between gap-3 p-3">
							<div className="min-w-0">
								<p className="truncate text-sm font-medium">{unit.name}</p>
								<p className="truncate text-xs text-muted-foreground">
									{formatCurrency(unit.daily_rate, { currency: getAppCurrency() })} per day · {unit.quantity} in stock
								</p>
							</div>
							<div className="flex items-center gap-1">
								{!unit.is_active && <StatusBadge status="inactive" />}
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(unit)} aria-label={`Edit ${unit.name}`}>
									<Edit className="size-4" />
								</Button>
								<ConfirmDialog
									trigger={
										<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" aria-label={`Delete ${unit.name}`}>
											<Trash2 className="size-4" />
										</Button>
									}
									title="Delete unit"
									description={`Delete "${unit.name}"? A unit with rentals can only be deactivated.`}
									confirmLabel="Delete"
									onConfirm={() => handleDelete(unit.id)}
								/>
							</div>
						</div>
					))}
				</div>
			)}
			<Button variant="outline" size="sm" className="justify-self-start" onClick={() => setEditing('new')}>
				<Plus className="size-4 mr-1.5" />
				Add unit
			</Button>
		</div>
	);
}

function UnitForm({ unit, onClose }: { unit: TUnit | null; onClose: () => void }) {
	const [name, setName] = useState(unit?.name ?? '');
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

		const parsed = unitRequestSchema.safeParse({ name, description, daily_rate: dailyRate ?? 0, quantity: quantity ?? 0, is_active: isActive, company_id: companyId });
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			await saveMutation.mutateAsync({ id: unit?.id ?? null, data: parsed.data });
			toast.success(unit ? 'Unit updated' : 'Unit added');
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="grid gap-4">
			<div className="grid gap-2">
				<Label htmlFor="unit_name">Name</Label>
				<Input id="unit_name" placeholder="e.g. Deluxe Room, Avanza B 1234, Tent 4P" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} disabled={isLoading} />
			</div>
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
					Back
				</Button>
				<Button type="submit" disabled={isLoading}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					Save unit
				</Button>
			</DialogFooter>
		</form>
	);
}
