'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/ui/phone-input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCreateCustomer, useUpdateCustomer } from '@/modules/customer/ui/hooks/use-customer';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { createCustomerSchema, type TCustomer } from '@/modules/customer/contracts';

interface CustomerFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	customer: TCustomer | null;
}

const toFormValues = (customer: TCustomer | null) => ({
	name: customer?.name ?? '',
	email: customer?.email ?? '',
	phone: customer?.phone ?? '',
	company: customer?.company ?? '',
	address: customer?.address ?? '',
	notes: customer?.notes ?? '',
	is_active: customer?.is_active ?? true,
});

export function CustomerFormModal({ isOpen, onClose, customer }: CustomerFormModalProps) {
	const [values, setValues] = useState(() => toFormValues(customer));
	const [error, setError] = useState('');

	const createMutation = useCreateCustomer({ onSuccess: onClose });
	const updateMutation = useUpdateCustomer({ onSuccess: onClose });
	const isLoading = createMutation.isPending || updateMutation.isPending;

	// Reset the form each time the dialog opens
	const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
	if (isOpen !== prevIsOpen) {
		setPrevIsOpen(isOpen);
		if (isOpen) {
			setValues(toFormValues(customer));
			setError('');
		}
	}

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = createCustomerSchema.safeParse(values);
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			if (customer) {
				await updateMutation.mutateAsync({ id: customer.id, data: parsed.data });
				toast.success('Customer updated');
			} else {
				await createMutation.mutateAsync(parsed.data);
				toast.success('Customer created');
			}
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{customer ? 'Edit Customer' : 'Create Customer'}</DialogTitle>
					<DialogDescription>{customer ? 'Update customer details.' : 'Add a new customer.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate>
					<div className="grid gap-4 py-4">
						<div className="grid gap-2">
							<Label htmlFor="name">Name</Label>
							<Input id="name" value={values.name} onChange={(e) => setField('name', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="email">Email</Label>
							<Input id="email" type="email" value={values.email} onChange={(e) => setField('email', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label>Phone</Label>
							<PhoneInput value={values.phone} onChange={(phone) => setField('phone', phone)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="company">Company</Label>
							<Input id="company" value={values.company} onChange={(e) => setField('company', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="address">Address</Label>
							<Textarea id="address" rows={3} value={values.address} onChange={(e) => setField('address', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="notes">Notes</Label>
							<Textarea id="notes" rows={2} value={values.notes} onChange={(e) => setField('notes', e.target.value)} disabled={isLoading} />
						</div>
						<div className="flex items-center justify-between">
							<Label htmlFor="is_active">Active</Label>
							<Switch id="is_active" checked={values.is_active} onCheckedChange={(checked) => setField('is_active', checked)} disabled={isLoading} />
						</div>
						{error && <p className="text-sm text-destructive">{error}</p>}
					</div>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
							Cancel
						</Button>
						<Button type="submit" disabled={isLoading}>
							{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
							{customer ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
