'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency } from '@/libs/currency';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { today } from '@/modules/invoice/ui/public';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, paymentRequestSchema, type TPaymentMethod } from '@/modules/payment/contracts';
import { usePayableInvoices, useRecordPayment } from '@/modules/payment/ui/hooks/use-payment';

interface PaymentFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** Preselected invoice, e.g. when opened from the invoice list */
	invoiceId: string | null;
	onRecorded: (paymentId: string) => void;
}

export function PaymentFormModal({ isOpen, onClose, invoiceId, onRecorded }: PaymentFormModalProps) {
	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>Record Payment</DialogTitle>
					<DialogDescription>The invoice is marked as paid once its balance reaches zero.</DialogDescription>
				</DialogHeader>
				{/* The dialog unmounts its content on close, so the form state resets by itself */}
				<PaymentForm initialInvoiceId={invoiceId} onClose={onClose} onRecorded={onRecorded} />
			</DialogContent>
		</Dialog>
	);
}

function PaymentForm({
	initialInvoiceId,
	onClose,
	onRecorded,
}: {
	initialInvoiceId: string | null;
	onClose: () => void;
	onRecorded: (paymentId: string) => void;
}) {
	const [invoiceId, setInvoiceId] = useState(initialInvoiceId ?? '');
	// `undefined` means "not typed yet": the field then follows the balance of the chosen invoice
	const [typedAmount, setTypedAmount] = useState<number | null | undefined>(undefined);
	const [paidOn, setPaidOn] = useState(() => today());
	const [method, setMethod] = useState<TPaymentMethod>('bank_transfer');
	const [reference, setReference] = useState('');
	const [note, setNote] = useState('');
	const [error, setError] = useState('');

	const { data, isLoading: isLoadingInvoices } = usePayableInvoices(true);
	const invoices = data?.data ?? [];
	const invoice = invoices.find((candidate) => candidate.id === invoiceId);
	const balance = invoice ? Math.round((invoice.total - invoice.paid) * 100) / 100 : null;
	const amount = typedAmount === undefined ? balance : typedAmount;
	const money = (value: number) => formatCurrency(value, { currency: invoice?.currency });

	const recordMutation = useRecordPayment();
	const isLoading = recordMutation.isPending;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = paymentRequestSchema.safeParse({
			invoice_id: invoice?.id ?? '',
			paid_on: paidOn,
			amount: amount ?? 0,
			method,
			reference,
			note,
		});
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}
		if (balance !== null && parsed.data.amount > balance) {
			setError('Amount is more than the balance due');
			return;
		}

		try {
			const result = await recordMutation.mutateAsync(parsed.data);
			toast.success('Payment recorded');
			onClose();
			if (result.data) onRecorded(result.data.id);
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<form onSubmit={handleSubmit} noValidate>
			<div className="grid gap-4 py-4">
				<div className="grid gap-2">
					<Label>Invoice</Label>
					<SearchableSelect
						options={invoices.map((option) => ({ value: option.id, label: `${option.number} — ${option.customer_name}` }))}
						value={invoiceId}
						onValueChange={(id) => { setInvoiceId(id); setTypedAmount(undefined); setError(''); }}
						placeholder={isLoadingInvoices ? 'Loading...' : 'Select an unpaid invoice'}
						emptyText="No unpaid invoice found."
						disabled={isLoading}
					/>
					{invoice && balance !== null && (
						<p className="text-xs text-muted-foreground">
							Total {money(invoice.total)} · Paid {money(invoice.paid)} · Balance {money(balance)}
						</p>
					)}
				</div>
				<div className="grid gap-4 sm:grid-cols-2">
					<div className="grid gap-2">
						<Label htmlFor="amount">Amount{invoice ? ` (${invoice.currency})` : ''}</Label>
						<NumberInput id="amount" placeholder="0" allowEmpty decimal hideControls min={0} value={amount} onChange={(value) => { setTypedAmount(value); setError(''); }} disabled={isLoading} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="paid_on">Payment date</Label>
						<Input id="paid_on" type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} disabled={isLoading} />
					</div>
				</div>
				<div className="grid gap-4 sm:grid-cols-2">
					<div className="grid gap-2">
						<Label>Method</Label>
						<Select value={method} onValueChange={(value) => setMethod(value as TPaymentMethod)} disabled={isLoading}>
							<SelectTrigger aria-label="Payment method">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{PAYMENT_METHODS.map((value) => (
									<SelectItem key={value} value={value}>{PAYMENT_METHOD_LABELS[value]}</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="reference">Reference</Label>
						<Input id="reference" placeholder="Transaction no. (optional)" value={reference} onChange={(e) => setReference(e.target.value)} disabled={isLoading} />
					</div>
				</div>
				<div className="grid gap-2">
					<Label htmlFor="note">Note</Label>
					<Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} disabled={isLoading} />
				</div>
				{error && <p className="text-sm text-destructive">{error}</p>}
			</div>
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
					Cancel
				</Button>
				<Button type="submit" disabled={isLoading || !invoice}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					Record payment
				</Button>
			</DialogFooter>
		</form>
	);
}
