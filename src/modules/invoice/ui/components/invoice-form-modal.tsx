'use client';

import { useRef, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatCurrency } from '@/libs/currency';
import { getAppCurrency } from '@/libs/dayjs';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { computeTotals } from '@/modules/invoice/calc';
import { invoiceRequestSchema, type TInvoiceDetail } from '@/modules/invoice/contracts';
import { useCustomerOptions, useInvoice, useProductOptions, useSaveInvoice, useTaxOptions } from '@/modules/invoice/ui/hooks/use-invoice';
import { today } from './invoice-status';

interface InvoiceFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	invoiceId: string | null;
}

export function InvoiceFormModal({ isOpen, onClose, invoiceId }: InvoiceFormModalProps) {
	const { data, isError } = useInvoice(isOpen ? invoiceId : null);
	const invoice = invoiceId ? data?.data : null;

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[760px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{invoiceId ? 'Edit Draft Invoice' : 'Create Invoice'}</DialogTitle>
					<DialogDescription>Saved as a draft. The invoice number is assigned when you issue it.</DialogDescription>
				</DialogHeader>
				{/* The dialog unmounts its content on close, so the form state resets by itself */}
				{invoiceId && !invoice ? (
					isError ? <p className="py-6 text-sm text-destructive">Failed to load the invoice.</p> : <Skeleton className="h-48 w-full" />
				) : (
					<InvoiceForm key={invoiceId ?? 'new'} invoice={invoice ?? null} onClose={onClose} />
				)}
			</DialogContent>
		</Dialog>
	);
}

type TRow = {
	key: number;
	product_id: string | null;
	name: string;
	description: string;
	unit: string;
	quantity: number | null;
	unit_price: number | null;
};

const NO_TAX = 'none';
const CUSTOM = 'custom';

const emptyRow = (key: number): TRow => ({ key, product_id: null, name: '', description: '', unit: '', quantity: 1, unit_price: null });

function InvoiceForm({ invoice, onClose }: { invoice: TInvoiceDetail | null; onClose: () => void }) {
	const [customerId, setCustomerId] = useState(invoice?.customer_id ?? '');
	const [issueDate, setIssueDate] = useState(() => invoice?.issue_date ?? today());
	const [dueDate, setDueDate] = useState(invoice?.due_date ?? '');
	const [discount, setDiscount] = useState<number | null>(invoice?.discount || null);
	// 'none', a tax from the list, or 'custom' for a draft that carries a rate no tax in the list has;
	// undefined on a new invoice until the list has loaded, which then picks the default tax
	const [taxChoice, setTaxChoice] = useState<string | undefined>(() => (invoice ? (invoice.tax_id ?? (invoice.tax_rate ? CUSTOM : NO_TAX)) : undefined));
	const [notes, setNotes] = useState(invoice?.notes ?? '');
	const [rows, setRows] = useState<TRow[]>(
		() =>
			invoice?.items.map((item, index) => ({
				key: index,
				product_id: item.product_id,
				name: item.name,
				description: item.description ?? '',
				unit: item.unit ?? '',
				quantity: item.quantity,
				unit_price: item.unit_price,
			})) ?? [emptyRow(0)],
	);
	const nextKey = useRef(rows.length);
	const [error, setError] = useState('');

	const customers = useCustomerOptions().data?.data ?? [];
	const products = useProductOptions().data?.data ?? [];
	const taxes = useTaxOptions().data?.data ?? [];
	const saveMutation = useSaveInvoice({ onSuccess: onClose });
	const isLoading = saveMutation.isPending;

	// A saved tax that is no longer on offer (deactivated, or from another company) keeps its rate as a custom one
	const choice = taxChoice ?? taxes.find((tax) => tax.is_default)?.id ?? NO_TAX;
	const chosenTax = taxes.find((tax) => tax.id === choice);
	const customRate = invoice?.tax_rate ?? 0;
	const keepsCustom = choice === CUSTOM || (!!invoice && choice !== NO_TAX && !chosenTax);
	const taxRate = chosenTax ? chosenTax.rate : keepsCustom ? customRate : 0;

	const currency = invoice?.currency ?? getAppCurrency();
	const money = (value: number) => formatCurrency(value, { currency });
	const totals = computeTotals({
		items: rows.map((row) => ({ quantity: row.quantity ?? 0, unit_price: row.unit_price ?? 0 })),
		discount: discount ?? 0,
		tax_rate: taxRate,
		currency,
	});

	const customerOptions = customers.map((customer) => ({
		value: customer.id,
		label: [customer.name, customer.company ?? customer.email].filter(Boolean).join(' — '),
	}));
	// Keep the saved customer selectable even if they have since been deactivated
	if (invoice && !customerOptions.some((option) => option.value === invoice.customer_id)) {
		customerOptions.unshift({ value: invoice.customer_id, label: invoice.customer_name });
	}
	const productOptions = products.map((product) => ({
		value: product.id,
		label: [product.name, product.sku].filter(Boolean).join(' — '),
	}));

	const updateRow = (key: number, patch: Partial<TRow>) => {
		setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
		setError('');
	};

	// Picking a product copies its details; they stay editable on this invoice
	const selectProduct = (key: number, productId: string) => {
		const product = products.find((candidate) => candidate.id === productId);
		if (!product) return;
		updateRow(key, {
			product_id: product.id,
			name: product.name,
			description: product.description?.slice(0, 1000) ?? '',
			unit: product.unit ?? '',
			unit_price: product.price,
		});
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (rows.some((row) => row.quantity === null || row.unit_price === null)) {
			setError('Every item needs a quantity and a price');
			return;
		}

		const parsed = invoiceRequestSchema.safeParse({
			customer_id: customerId,
			issue_date: issueDate,
			due_date: dueDate,
			discount: discount ?? 0,
			tax_id: chosenTax ? chosenTax.id : null,
			tax_rate: taxRate,
			notes,
			items: rows,
		});
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}
		if (totals.discountExceedsSubtotal) {
			setError('Discount cannot exceed the subtotal');
			return;
		}

		try {
			await saveMutation.mutateAsync({ id: invoice?.id ?? null, data: parsed.data });
			toast.success(invoice ? 'Invoice updated' : 'Draft invoice created');
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<form onSubmit={handleSubmit} noValidate>
			<div className="grid gap-4 py-4">
				<div className="grid gap-2">
					<Label>Customer</Label>
					<SearchableSelect
						options={customerOptions}
						value={customerId}
						onValueChange={(id) => { setCustomerId(id); setError(''); }}
						placeholder="Select customer"
						emptyText="No active customer found."
						disabled={isLoading}
					/>
				</div>
				<div className="grid gap-4 sm:grid-cols-2">
					<div className="grid gap-2">
						<Label htmlFor="issue_date">Invoice date</Label>
						<Input id="issue_date" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} disabled={isLoading} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="due_date">Due date</Label>
						<Input id="due_date" type="date" min={issueDate} value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={isLoading} />
					</div>
				</div>

				<div className="grid gap-3">
					<Label>Items</Label>
					{rows.map((row, index) => (
						<div key={row.key} className="grid gap-2 rounded-md border p-3">
							<div className="flex items-center gap-2">
								<SearchableSelect
									options={productOptions}
									value={row.product_id ?? ''}
									onValueChange={(id) => selectProduct(row.key, id)}
									placeholder="Pick a product (optional)"
									emptyText="No active product found."
									disabled={isLoading}
								/>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="h-9 w-9 shrink-0 p-0 text-destructive hover:text-destructive/80"
									onClick={() => setRows((current) => current.filter((candidate) => candidate.key !== row.key))}
									disabled={isLoading || rows.length === 1}
									aria-label={`Remove item ${index + 1}`}
								>
									<Trash2 className="size-4" />
								</Button>
							</div>
							<Input
								aria-label="Item name"
								placeholder="Item name"
								value={row.name}
								onChange={(e) => updateRow(row.key, { name: e.target.value })}
								disabled={isLoading}
							/>
							<div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:items-center">
								<NumberInput aria-label="Quantity" placeholder="Qty" allowEmpty decimal hideControls min={0} value={row.quantity} onChange={(quantity) => updateRow(row.key, { quantity })} disabled={isLoading} />
								<Input aria-label="Unit" placeholder="Unit" value={row.unit} onChange={(e) => updateRow(row.key, { unit: e.target.value })} disabled={isLoading} />
								<NumberInput aria-label="Unit price" placeholder="Unit price" allowEmpty decimal hideControls min={0} value={row.unit_price} onChange={(unit_price) => updateRow(row.key, { unit_price })} disabled={isLoading} />
								<p className="text-right text-sm font-medium tabular-nums">{money(totals.lines[index])}</p>
							</div>
						</div>
					))}
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="justify-self-start"
						onClick={() => setRows((current) => [...current, emptyRow(nextKey.current++)])}
						disabled={isLoading || rows.length >= 100}
					>
						<Plus className="size-4 mr-1.5" />
						Add item
					</Button>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div className="grid gap-2">
						<Label htmlFor="discount">Discount ({currency})</Label>
						<NumberInput id="discount" placeholder="0" allowEmpty decimal hideControls min={0} value={discount} onChange={setDiscount} disabled={isLoading} />
					</div>
					<div className="grid gap-2">
						<Label>Tax</Label>
						<Select value={keepsCustom && !chosenTax ? CUSTOM : choice} onValueChange={(value) => value && setTaxChoice(value)} disabled={isLoading}>
							<SelectTrigger aria-label="Tax">
								{/* Written out, so it is right when the list arrives after the form opens */}
								<SelectValue>{chosenTax ? `${chosenTax.name} (${chosenTax.rate}%)` : keepsCustom ? `Custom (${customRate}%)` : 'No tax'}</SelectValue>
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={NO_TAX}>No tax</SelectItem>
								{taxes.map((tax) => (
									<SelectItem key={tax.id} value={tax.id}>{tax.name} ({tax.rate}%)</SelectItem>
								))}
								{keepsCustom && <SelectItem value={CUSTOM}>Custom ({customRate}%)</SelectItem>}
							</SelectContent>
						</Select>
					</div>
				</div>
				<div className="grid gap-2">
					<Label htmlFor="notes">Notes</Label>
					<Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={isLoading} />
				</div>

				<dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-y-1 text-sm tabular-nums">
					<dt>Subtotal</dt><dd className="text-right">{money(totals.subtotal)}</dd>
					<dt>Discount</dt><dd className="text-right">-{money(totals.discount)}</dd>
					<dt>Tax</dt><dd className="text-right">{money(totals.tax_amount)}</dd>
					<dt className="border-t pt-1 font-semibold">Total</dt><dd className="border-t pt-1 text-right font-semibold">{money(totals.total)}</dd>
				</dl>
				{error && <p className="text-sm text-destructive">{error}</p>}
			</div>
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
					Cancel
				</Button>
				<Button type="submit" disabled={isLoading}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					Save draft
				</Button>
			</DialogFooter>
		</form>
	);
}
