'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { NumberInput } from '@/components/ui/number-input';
import { CompanyScopeSwitch } from '@/modules/company/ui/public';
import { createTaxSchema, type TTax } from '@/modules/tax/contracts';
import { useSaveTax } from '@/modules/tax/ui/hooks/use-tax';

/** Mounted only while open, so it starts from the record each time. `null` creates one */
export function TaxFormModal({ record, onClose }: { record: TTax | null; onClose: () => void }) {
	const [values, setValues] = useState({
		name: record?.name ?? '',
		rate: record?.rate ?? (null as number | null),
		company_id: record?.company_id ?? (null as string | null),
		is_default: record?.is_default ?? false,
		description: record?.description ?? '',
		is_active: record?.is_active ?? true,
	});
	const [error, setError] = useState('');
	const save = useSaveTax();

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();

		const parsed = createTaxSchema.safeParse({ ...values, rate: values.rate ?? Number.NaN });
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		try {
			await save.mutateAsync({ id: record?.id, data: parsed.data });
			toast.success(record ? 'Tax updated' : 'Tax created');
			onClose();
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{record ? 'Edit Tax' : 'Create Tax'}</DialogTitle>
					<DialogDescription>{record ? 'Update the details.' : 'Add a new tax.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate className="grid gap-4">
					<div className="grid gap-2">
						<Label htmlFor="name">Name</Label>
						<Input id="name" value={values.name} onChange={(e) => setField('name', e.target.value)} disabled={save.isPending} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="rate">Rate (%)</Label>
						<NumberInput id="rate" allowEmpty decimal hideControls min={0} max={100} value={values.rate} onChange={(value) => setField('rate', value)} disabled={save.isPending} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="description">Description</Label>
						<Textarea id="description" rows={3} value={values.description} onChange={(e) => setField('description', e.target.value)} disabled={save.isPending} />
					</div>
					<div className="flex items-center justify-between">
						<Label htmlFor="is_default">Default for new invoices</Label>
						<Switch id="is_default" checked={values.is_default} onCheckedChange={(checked) => setField('is_default', checked)} disabled={save.isPending} />
					</div>
					<CompanyScopeSwitch value={values.company_id} onChange={(id) => setField('company_id', id)} disabled={save.isPending} />
					<div className="flex items-center justify-between">
						<Label htmlFor="is_active">Active</Label>
						<Switch id="is_active" checked={values.is_active} onCheckedChange={(checked) => setField('is_active', checked)} disabled={save.isPending} />
					</div>
					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
							Cancel
						</Button>
						<Button type="submit" disabled={save.isPending}>
							{save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
							{record ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
