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
import dayjs, { getAppCurrency, getAppTimezone } from '@/libs/dayjs';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { appointmentRequestSchema, type TAppointment } from '@/modules/appointment/contracts';
import { addMinutes, openingOn, toMinutes } from '@/modules/appointment/time';
import {
	useAppointment,
	useCustomerOptions,
	useResources,
	useSaveAppointment,
	useServiceOptions,
} from '@/modules/appointment/ui/hooks/use-appointment';

const DEFAULT_DURATION = 60;

/** What a new booking starts with, e.g. the day and resource picked on the schedule */
export type TAppointmentDefaults = { date?: string; resource_id?: string };

interface AppointmentFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	appointmentId: string | null;
	defaults?: TAppointmentDefaults;
}

export function AppointmentFormModal({ isOpen, onClose, appointmentId, defaults }: AppointmentFormModalProps) {
	const { data, isError } = useAppointment(isOpen ? appointmentId : null);
	const appointment = appointmentId ? data?.data : null;

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{appointmentId ? 'Edit Appointment' : 'New Appointment'}</DialogTitle>
					<DialogDescription>Times are in the business timezone set under Settings.</DialogDescription>
				</DialogHeader>
				{/* The dialog unmounts its content on close, so the form state resets by itself */}
				{appointmentId && !appointment ? (
					isError ? <p className="py-6 text-sm text-destructive">Failed to load the appointment.</p> : <Skeleton className="h-48 w-full" />
				) : (
					<AppointmentForm key={appointmentId ?? 'new'} appointment={appointment ?? null} defaults={defaults} onClose={onClose} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function AppointmentForm({
	appointment,
	defaults,
	onClose,
}: {
	appointment: TAppointment | null;
	defaults?: TAppointmentDefaults;
	onClose: () => void;
}) {
	const [customerId, setCustomerId] = useState(appointment?.customer_id ?? '');
	const [productId, setProductId] = useState(appointment?.product_id ?? null);
	const [serviceName, setServiceName] = useState(appointment?.service_name ?? '');
	const [price, setPrice] = useState<number | null>(appointment?.price ?? null);
	const [resourceId, setResourceId] = useState(appointment?.resource_id ?? defaults?.resource_id ?? '');
	const [date, setDate] = useState(() => appointment?.date ?? defaults?.date ?? dayjs().tz(getAppTimezone()).format('YYYY-MM-DD'));
	const [startTime, setStartTime] = useState(appointment?.start_time ?? '');
	const [duration, setDuration] = useState<number | null>(
		appointment ? toMinutes(appointment.end_time) - toMinutes(appointment.start_time) : DEFAULT_DURATION,
	);
	const [notes, setNotes] = useState(appointment?.notes ?? '');
	const [error, setError] = useState('');

	const customers = useCustomerOptions().data?.data ?? [];
	const services = useServiceOptions().data?.data ?? [];
	const resources = useResources().data?.data ?? [];
	const saveMutation = useSaveAppointment({ onSuccess: onClose });
	const isLoading = saveMutation.isPending;
	const currency = appointment?.currency ?? getAppCurrency();

	const customerOptions = customers.map((customer) => ({
		value: customer.id,
		label: [customer.name, customer.company ?? customer.email].filter(Boolean).join(' — '),
	}));
	// Keep the saved customer selectable even if they have since been deactivated
	if (appointment && !customerOptions.some((option) => option.value === appointment.customer_id)) {
		customerOptions.unshift({ value: appointment.customer_id, label: appointment.customer_name });
	}
	const serviceOptions = services.map((service) => ({ value: service.id, label: [service.name, service.sku].filter(Boolean).join(' — ') }));
	const resourceOptions = resources.filter((resource) => resource.is_active || resource.id === appointment?.resource_id);

	const resource = resources.find((candidate) => candidate.id === resourceId);
	const opening = resource && date ? openingOn(resource.hours, date) : null;
	const endTime = startTime && duration ? addMinutes(startTime, duration) : null;

	const change = <T,>(setter: (value: T) => void) => (value: T) => {
		setter(value);
		setError('');
	};

	// Picking a service copies its name and price; both stay editable on this booking
	const selectService = (id: string) => {
		const service = services.find((candidate) => candidate.id === id);
		if (!service) return;
		setProductId(service.id);
		setServiceName(service.name);
		setPrice(service.price);
		setError('');
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = appointmentRequestSchema.safeParse({
			customer_id: customerId,
			resource_id: resourceId,
			product_id: productId,
			service_name: serviceName,
			price: price ?? 0,
			date,
			start_time: startTime,
			duration_minutes: duration ?? 0,
			notes,
		});
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			await saveMutation.mutateAsync({ id: appointment?.id ?? null, data: parsed.data });
			toast.success(appointment ? 'Appointment updated' : 'Appointment booked');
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
						disabled={isLoading}
					/>
				</div>

				<div className="grid gap-2">
					<Label>Service</Label>
					<SearchableSelect
						options={serviceOptions}
						value={productId ?? ''}
						onValueChange={selectService}
						placeholder="Pick from products (optional)"
						emptyText="No active product found."
						disabled={isLoading}
					/>
					<div className="grid gap-2 sm:grid-cols-[1fr_180px]">
						<Input aria-label="Service name" placeholder="Service name" value={serviceName} onChange={(e) => change(setServiceName)(e.target.value)} disabled={isLoading} />
						<NumberInput aria-label={`Price (${currency})`} placeholder={`Price (${currency})`} allowEmpty decimal hideControls min={0} value={price} onChange={change(setPrice)} disabled={isLoading} />
					</div>
				</div>

				<div className="grid gap-2">
					<Label>Resource</Label>
					<Select value={resourceId} onValueChange={change(setResourceId)} disabled={isLoading}>
						<SelectTrigger aria-label="Resource">
							<SelectValue placeholder={resourceOptions.length ? 'Select staff, room or field' : 'Add a resource first'} />
						</SelectTrigger>
						<SelectContent>
							{resourceOptions.map((option) => (
								<SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				<div className="grid gap-4 sm:grid-cols-3">
					<div className="grid gap-2">
						<Label htmlFor="date">Date</Label>
						<Input id="date" type="date" value={date} onChange={(e) => change(setDate)(e.target.value)} disabled={isLoading} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="start_time">Start</Label>
						<Input id="start_time" type="time" value={startTime} onChange={(e) => change(setStartTime)(e.target.value)} disabled={isLoading} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="duration">Duration (minutes)</Label>
						<NumberInput id="duration" allowEmpty hideControls min={5} max={1440} value={duration} onChange={change(setDuration)} disabled={isLoading} />
					</div>
				</div>
				{resource && date && (
					<p className="text-xs text-muted-foreground">
						{opening ? `Open ${opening.open} – ${opening.close}` : 'Closed on this day'}
						{endTime && ` · Ends at ${endTime}`}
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
					{appointment ? 'Save changes' : 'Book appointment'}
				</Button>
			</DialogFooter>
		</form>
	);
}
