'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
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
import dayjs, { getAppCurrency, getAppTimezone } from '@/libs/dayjs';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { computeTotals } from '@/modules/invoice/contracts';
import { addDays, daysBetween } from '@/modules/rental/availability';
import { MAX_DAYS, rentalRequestSchema, type TRental } from '@/modules/rental/contracts';
import { useCustomerOptions, useFreeStock, useRental, useSaveRental, useUnits } from '@/modules/rental/ui/hooks/use-rental';

/** What a new booking starts with, e.g. the unit and day picked on the availability grid */
export type TRentalDefaults = { unit_id?: string; start_date?: string };

interface RentalFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	rentalId: string | null;
	defaults?: TRentalDefaults;
}

export function RentalFormModal({ isOpen, onClose, rentalId, defaults }: RentalFormModalProps) {
	const { data, isError } = useRental(isOpen ? rentalId : null);
	const units = useUnits();
	const rental = rentalId ? data?.data : null;
	// A new booking copies the picked unit's rate, so the units must be there first
	const isLoading = (rentalId && !rental) || units.isLoading;

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{rentalId ? 'Edit Rental' : 'New Rental'}</DialogTitle>
					<DialogDescription>Charged per day. The return date itself is not charged.</DialogDescription>
				</DialogHeader>
				{/* The dialog unmounts its content on close, so the form state resets by itself */}
				{isLoading ? (
					isError ? <p className="py-6 text-sm text-destructive">Failed to load the rental.</p> : <Skeleton className="h-48 w-full" />
				) : (
					<RentalForm key={rentalId ?? 'new'} rental={rental ?? null} defaults={defaults} onClose={onClose} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function RentalForm({ rental, defaults, onClose }: { rental: TRental | null; defaults?: TRentalDefaults; onClose: () => void }) {
	const units = useUnits().data?.data ?? [];
	const customers = useCustomerOptions().data?.data ?? [];

	const [customerId, setCustomerId] = useState(rental?.customer_id ?? '');
	const [unitId, setUnitId] = useState(rental?.unit_id ?? defaults?.unit_id ?? '');
	const [quantity, setQuantity] = useState<number | null>(rental?.quantity ?? 1);
	const [startDate, setStartDate] = useState(() => rental?.start_date ?? defaults?.start_date ?? dayjs().tz(getAppTimezone()).format('YYYY-MM-DD'));
	const [endDate, setEndDate] = useState(() => rental?.end_date ?? addDays(startDate, 1));
	const [dailyRate, setDailyRate] = useState<number | null>(
		() => rental?.daily_rate ?? units.find((unit) => unit.id === defaults?.unit_id)?.daily_rate ?? null,
	);
	const [notes, setNotes] = useState(rental?.notes ?? '');
	const [error, setError] = useState('');

	const saveMutation = useSaveRental({ onSuccess: onClose });
	const isLoading = saveMutation.isPending;
	// While the items are out, only the return date, rate and notes can change
	const isOut = rental?.status === 'active';
	const currency = rental?.currency ?? getAppCurrency();

	const days = startDate && endDate ? daysBetween(startDate, endDate) : 0;
	const hasRange = days > 0 && days <= MAX_DAYS;
	const stock = useFreeStock(unitId && hasRange ? { unit_id: unitId, start: startDate, end: endDate, ...(rental ? { exclude: rental.id } : {}) } : null);
	const free = stock.data?.data?.free;
	const total = hasRange
		? computeTotals({ items: [{ quantity: days * (quantity ?? 0), unit_price: dailyRate ?? 0 }], discount: 0, tax_rate: 0, currency }).total
		: 0;

	const customerOptions = customers.map((customer) => ({
		value: customer.id,
		label: [customer.name, customer.company ?? customer.email].filter(Boolean).join(' — '),
	}));
	// Keep the saved customer selectable even if they have since been deactivated
	if (rental && !customerOptions.some((option) => option.value === rental.customer_id)) {
		customerOptions.unshift({ value: rental.customer_id, label: rental.customer_name });
	}
	const unitOptions = units.filter((unit) => unit.is_active || unit.id === rental?.unit_id);

	const change = <T,>(setter: (value: T) => void) => (value: T) => {
		setter(value);
		setError('');
	};

	// Picking a unit copies its rate; it stays editable on this booking
	const selectUnit = (id: string) => {
		setUnitId(id);
		setDailyRate(units.find((unit) => unit.id === id)?.daily_rate ?? null);
		setError('');
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = rentalRequestSchema.safeParse({
			customer_id: customerId,
			unit_id: unitId,
			quantity: quantity ?? 0,
			start_date: startDate,
			end_date: endDate,
			daily_rate: dailyRate ?? 0,
			notes,
		});
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			await saveMutation.mutateAsync({ id: rental?.id ?? null, data: parsed.data });
			toast.success(rental ? 'Rental updated' : 'Rental booked');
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
						onValueChange={change(setCustomerId)}
						placeholder="Select customer"
						emptyText="No active customer found."
						disabled={isLoading || isOut}
					/>
				</div>

				<div className="grid gap-4 sm:grid-cols-[1fr_120px]">
					<div className="grid gap-2">
						<Label>Item</Label>
						<Select value={unitId} onValueChange={selectUnit} disabled={isLoading || isOut}>
							<SelectTrigger aria-label="Item">
								<SelectValue placeholder={unitOptions.length ? 'Select item' : 'Add a rental item first'} />
							</SelectTrigger>
							<SelectContent>
								{unitOptions.map((unit) => (
									<SelectItem key={unit.id} value={unit.id}>{unit.name}</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="quantity">Quantity</Label>
						<NumberInput id="quantity" allowEmpty hideControls min={1} value={quantity} onChange={change(setQuantity)} disabled={isLoading || isOut} />
					</div>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div className="grid gap-2">
						<Label htmlFor="start_date">Start date</Label>
						<Input
							id="start_date"
							type="date"
							value={startDate}
							onChange={(e) => {
								change(setStartDate)(e.target.value);
								// Keep the range valid as the start moves past the return date
								if (e.target.value && endDate <= e.target.value) setEndDate(addDays(e.target.value, 1));
							}}
							disabled={isLoading || isOut}
						/>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="end_date">Return date</Label>
						<Input id="end_date" type="date" value={endDate} onChange={(e) => change(setEndDate)(e.target.value)} disabled={isLoading} />
					</div>
				</div>

				<div className="grid gap-2">
					<Label htmlFor="daily_rate">Rate per day ({currency})</Label>
					<NumberInput id="daily_rate" allowEmpty decimal hideControls min={0} value={dailyRate} onChange={change(setDailyRate)} disabled={isLoading} />
				</div>

				{hasRange && (
					<p className="text-sm">
						{days} {days === 1 ? 'day' : 'days'} · Total <span className="font-semibold">{formatCurrency(total, { currency })}</span>
						{free !== undefined && (
							<span className={free >= (quantity ?? 0) ? 'text-muted-foreground' : 'text-destructive'}> · {free} available</span>
						)}
					</p>
				)}

				<div className="grid gap-2">
					<Label htmlFor="notes">Notes</Label>
					<Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={isLoading} />
				</div>
				{error && <p className="text-sm text-destructive">{error}</p>}
			</div>
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
					Cancel
				</Button>
				<Button type="submit" disabled={isLoading}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					{rental ? 'Save changes' : 'Book rental'}
				</Button>
			</DialogFooter>
		</form>
	);
}
