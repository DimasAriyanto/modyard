'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { createUomSchema, type TUom } from '@/modules/uom/contracts';
import { useSaveUom, useUoms } from '@/modules/uom/ui/hooks/use-uom';

const NONE = 'none';

/** Mounted only while open, so it starts from the record each time. `null` creates one */
export function UomFormModal({ record, onClose }: { record: TUom | null; onClose: () => void }) {
	const [values, setValues] = useState({
		name: record?.name ?? '',
		base_id: record?.base_id ?? NONE,
		factor: record?.factor ?? (null as number | null),
		description: record?.description ?? '',
		is_active: record?.is_active ?? true,
	});
	const [error, setError] = useState('');
	const save = useSaveUom();
	// Only base units can be a base: no chains of conversions
	const bases = (useUoms({ limit: 100 }).data?.data ?? []).filter((uom) => !uom.base_id && uom.id !== record?.id);

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();

		const parsed = createUomSchema.safeParse({ ...values, base_id: values.base_id === NONE ? null : values.base_id, factor: values.base_id === NONE ? null : values.factor });
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		try {
			await save.mutateAsync({ id: record?.id, data: parsed.data });
			toast.success(record ? 'Uom updated' : 'Uom created');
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
					<DialogTitle>{record ? 'Edit Uom' : 'Create Uom'}</DialogTitle>
					<DialogDescription>{record ? 'Update the details.' : 'Add a new uom.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate className="grid gap-4">
					<div className="grid gap-2">
						<Label htmlFor="name">Name</Label>
						<Input id="name" value={values.name} onChange={(e) => setField('name', e.target.value)} disabled={save.isPending} />
					</div>
					<div className="grid gap-2">
						<Label>Multiple of</Label>
						<Select value={values.base_id} onValueChange={(value) => setField('base_id', value)} disabled={save.isPending}>
							<SelectTrigger aria-label="Base unit">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={NONE}>None, this is a base unit</SelectItem>
								{bases.map((base) => (
									<SelectItem key={base.id} value={base.id}>{base.name}</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{values.base_id !== NONE && (
						<div className="grid gap-2">
							<Label htmlFor="factor">How many {bases.find((base) => base.id === values.base_id)?.name ?? 'base units'} in one {values.name || 'of this unit'}</Label>
							<NumberInput id="factor" allowEmpty decimal hideControls min={0} value={values.factor} onChange={(value) => setField('factor', value)} disabled={save.isPending} />
						</div>
					)}
					<div className="grid gap-2">
						<Label htmlFor="description">Description</Label>
						<Textarea id="description" rows={3} value={values.description} onChange={(e) => setField('description', e.target.value)} disabled={save.isPending} />
					</div>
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
