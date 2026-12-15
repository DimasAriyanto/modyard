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
import { useCreateContact, useUpdateContact } from '@/modules/contact/ui/hooks/use-contact';
import { CompanyScopeSwitch } from '@/modules/company/ui/public';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { createContactSchema, type TContact } from '@/modules/contact/contracts';

interface ContactFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	contact: TContact | null;
}

const toFormValues = (contact: TContact | null) => ({
	name: contact?.name ?? '',
	email: contact?.email ?? '',
	phone: contact?.phone ?? '',
	company: contact?.company ?? '',
	address: contact?.address ?? '',
	notes: contact?.notes ?? '',
	is_customer: contact?.is_customer ?? true,
	is_supplier: contact?.is_supplier ?? false,
	is_active: contact?.is_active ?? true,
	company_id: contact?.company_id ?? null,
});

export function ContactFormModal({ isOpen, onClose, contact }: ContactFormModalProps) {
	const [values, setValues] = useState(() => toFormValues(contact));
	const [error, setError] = useState('');

	const createMutation = useCreateContact({ onSuccess: onClose });
	const updateMutation = useUpdateContact({ onSuccess: onClose });
	const isLoading = createMutation.isPending || updateMutation.isPending;

	// Reset the form each time the dialog opens
	const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
	if (isOpen !== prevIsOpen) {
		setPrevIsOpen(isOpen);
		if (isOpen) {
			setValues(toFormValues(contact));
			setError('');
		}
	}

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = createContactSchema.safeParse(values);
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			if (contact) {
				await updateMutation.mutateAsync({ id: contact.id, data: parsed.data });
				toast.success('Contact updated');
			} else {
				await createMutation.mutateAsync(parsed.data);
				toast.success('Contact created');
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
					<DialogTitle>{contact ? 'Edit Contact' : 'Create Contact'}</DialogTitle>
					<DialogDescription>{contact ? 'Update contact details.' : 'Add a new contact.'}</DialogDescription>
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
							<Label htmlFor="is_customer">Customer</Label>
							<Switch id="is_customer" checked={values.is_customer} onCheckedChange={(checked) => setField('is_customer', checked)} disabled={isLoading} />
						</div>
						<div className="flex items-center justify-between">
							<Label htmlFor="is_supplier">Supplier</Label>
							<Switch id="is_supplier" checked={values.is_supplier} onCheckedChange={(checked) => setField('is_supplier', checked)} disabled={isLoading} />
						</div>
						<div className="flex items-center justify-between">
							<Label htmlFor="is_active">Active</Label>
							<Switch id="is_active" checked={values.is_active} onCheckedChange={(checked) => setField('is_active', checked)} disabled={isLoading} />
						</div>
						<CompanyScopeSwitch value={values.company_id} onChange={(id) => setField('company_id', id)} disabled={isLoading} />
						{error && <p className="text-sm text-destructive">{error}</p>}
					</div>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
							Cancel
						</Button>
						<Button type="submit" disabled={isLoading}>
							{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
							{contact ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
