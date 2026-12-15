'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency } from '@/libs/currency';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { voidPaymentSchema, type TPayment } from '@/modules/payment/contracts';
import { useVoidPayment } from '@/modules/payment/ui/hooks/use-payment';

export function PaymentVoidDialog({ payment, onClose }: { payment: TPayment | null; onClose: () => void }) {
	return (
		<Dialog open={!!payment} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[440px]">
				{payment && <VoidForm payment={payment} onClose={onClose} />}
			</DialogContent>
		</Dialog>
	);
}

function VoidForm({ payment, onClose }: { payment: TPayment; onClose: () => void }) {
	const [reason, setReason] = useState('');
	const [error, setError] = useState('');
	const voidMutation = useVoidPayment();
	const isLoading = voidMutation.isPending;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = voidPaymentSchema.safeParse({ reason });
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			await voidMutation.mutateAsync({ id: payment.id, reason: parsed.data.reason });
			toast.success('Payment voided');
			onClose();
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<form onSubmit={handleSubmit} noValidate>
			<DialogHeader>
				<DialogTitle>Void payment</DialogTitle>
				<DialogDescription>
					{payment.number} — {formatCurrency(payment.amount, { currency: payment.currency })} for {payment.invoice_number}. The
					payment stays on record but no longer counts. This cannot be undone.
				</DialogDescription>
			</DialogHeader>
			<div className="grid gap-2 py-4">
				<Label htmlFor="reason">Reason</Label>
				<Textarea id="reason" rows={2} value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} disabled={isLoading} />
				{error && <p className="text-sm text-destructive">{error}</p>}
			</div>
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
					Cancel
				</Button>
				<Button type="submit" variant="destructive" disabled={isLoading}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					Void payment
				</Button>
			</DialogFooter>
		</form>
	);
}
