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
import { create__Pascal__Schema, type T__Pascal__ } from '@/modules/__kebab__/contracts';
import { useSave__Pascal__ } from '@/modules/__kebab__/ui/hooks/use-__kebab__';

/** Mounted only while open, so it starts from the record each time. `null` creates one */
export function __Pascal__FormModal({ record, onClose }: { record: T__Pascal__ | null; onClose: () => void }) {
	const [values, setValues] = useState({
		name: record?.name ?? '',
		description: record?.description ?? '',
		is_active: record?.is_active ?? true,
	});
	const [error, setError] = useState('');
	const save = useSave__Pascal__();

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();

		const parsed = create__Pascal__Schema.safeParse(values);
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		try {
			await save.mutateAsync({ id: record?.id, data: parsed.data });
			toast.success(record ? '__Title__ updated' : '__Title__ created');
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
					<DialogTitle>{record ? 'Edit __Title__' : 'Create __Title__'}</DialogTitle>
					<DialogDescription>{record ? 'Update the details.' : 'Add a new __lower__.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate className="grid gap-4">
					<div className="grid gap-2">
						<Label htmlFor="name">Name</Label>
						<Input id="name" value={values.name} onChange={(e) => setField('name', e.target.value)} disabled={save.isPending} />
					</div>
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
