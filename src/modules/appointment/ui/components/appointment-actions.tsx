'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, CheckCheck, CircleCheck, Edit, ReceiptText, Undo2, UserX, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuthContext } from '@/contexts/auth-context';
import dayjs, { getAppTimezone } from '@/libs/dayjs';
import { toastMutationError } from '@/libs/toast';
import { cn } from '@/libs/utils';
import { APPOINTMENT_TRANSITIONS, EDITABLE_STATUSES, type TAppointment, type TAppointmentAction } from '@/modules/appointment/contracts';
import { useAppointmentAction, useInvoiceAppointment } from '@/modules/appointment/ui/hooks/use-appointment';

type TKind = TAppointmentAction | 'invoice';
type TRowAction = TKind | 'edit' | 'view_invoice';

const ROW_ACTIONS: Record<TRowAction, { label: string; icon: LucideIcon; destructive?: boolean }> = {
	edit: { label: 'Edit', icon: Edit },
	confirm: { label: 'Confirm', icon: CircleCheck },
	complete: { label: 'Complete', icon: CheckCheck },
	no_show: { label: 'Mark as no show', icon: UserX },
	cancel: { label: 'Cancel appointment', icon: Ban, destructive: true },
	reopen: { label: 'Reopen', icon: Undo2 },
	invoice: { label: 'Create invoice', icon: ReceiptText },
	view_invoice: { label: 'Open invoice', icon: ReceiptText },
};

const CONFIRMATIONS: Record<TKind, { title: string; description: string; done: string }> = {
	confirm: { title: 'Confirm appointment', description: 'Mark this booking as confirmed.', done: 'Appointment confirmed' },
	complete: { title: 'Complete appointment', description: 'The service has been delivered.', done: 'Appointment completed' },
	no_show: { title: 'Mark as no show', description: 'The customer did not come. The time slot becomes free again.', done: 'Marked as no show' },
	cancel: { title: 'Cancel appointment', description: 'The time slot becomes free again. This cannot be undone.', done: 'Appointment cancelled' },
	reopen: { title: 'Reopen appointment', description: 'Return this appointment to confirmed.', done: 'Appointment reopened' },
	invoice: { title: 'Create invoice', description: 'A draft invoice is created for this service.', done: 'Draft invoice created' },
};

function invoiceUrl(invoice: NonNullable<TAppointment['invoice']>) {
	const query = invoice.number ? `keywords=${encodeURIComponent(invoice.number)}` : `status=${invoice.status}`;

	return `/gundala-admin/d/invoice?${query}`;
}

function availableActions(appointment: TAppointment, can: (permission: string) => boolean): TRowAction[] {
	const canManage = can('menu.appointment.manage');
	const hasInvoice = appointment.invoice && appointment.invoice.status !== 'void';
	// The server has the final word; this only hides what is obviously too early
	const upcoming = appointment.date > dayjs().tz(getAppTimezone()).format('YYYY-MM-DD');

	const statusActions = (Object.keys(APPOINTMENT_TRANSITIONS) as TAppointmentAction[]).filter(
		(action) =>
			APPOINTMENT_TRANSITIONS[action].from.includes(appointment.status) &&
			!(upcoming && (action === 'complete' || action === 'no_show')),
	);

	const actions: TRowAction[] = canManage
		? [...(EDITABLE_STATUSES.includes(appointment.status) ? ['edit' as const] : []), ...statusActions]
		: [];

	if (hasInvoice && can('menu.invoice.view')) actions.push('view_invoice');
	if (!hasInvoice && appointment.status !== 'cancelled' && canManage && can('menu.invoice.manage')) actions.push('invoice');

	return actions;
}

/**
 * The buttons for one appointment plus their confirmation, shared by the list and the schedule.
 * `onEdit` opens the booking form.
 */
export function useAppointmentActions(onEdit: (appointment: TAppointment) => void) {
	const [confirm, setConfirm] = useState<{ kind: TKind; appointment: TAppointment } | null>(null);
	const router = useRouter();
	const { role, permissions } = useAuthContext();
	const can = (permission: string) => role === 'admin' || (permissions ?? []).includes(permission);

	const close = () => setConfirm(null);
	const actionMutation = useAppointmentAction({ onSuccess: close });
	const invoiceMutation = useInvoiceAppointment({ onSuccess: close });
	const isPending = actionMutation.isPending || invoiceMutation.isPending;

	const run = (action: TRowAction, appointment: TAppointment) => {
		if (action === 'edit') onEdit(appointment);
		else if (action === 'view_invoice') {
			if (appointment.invoice) router.push(invoiceUrl(appointment.invoice));
		} else setConfirm({ kind: action, appointment });
	};

	const handleConfirm = async () => {
		if (!confirm) return;
		const { kind, appointment } = confirm;
		try {
			if (kind === 'invoice') await invoiceMutation.mutateAsync(appointment.id);
			else await actionMutation.mutateAsync({ id: appointment.id, action: kind });
			toast.success(CONFIRMATIONS[kind].done);
		} catch (err) {
			toastMutationError(err);
		}
	};

	const renderActions = (appointment: TAppointment) => (
		<div className="flex items-center gap-1">
			{availableActions(appointment, can).map((action) => {
				const { label, icon: ActionIcon, destructive } = ROW_ACTIONS[action];
				return (
					<Button
						key={action}
						variant="ghost"
						size="sm"
						onClick={() => run(action, appointment)}
						className={cn('h-8 w-8 p-0', destructive && 'text-destructive hover:text-destructive/80')}
						title={label}
						aria-label={label}
					>
						<ActionIcon className="w-4 h-4" />
					</Button>
				);
			})}
		</div>
	);

	const confirmation = confirm ? CONFIRMATIONS[confirm.kind] : null;
	const dialog = (
		<AlertDialog open={!!confirm} onOpenChange={(open) => !open && close()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
					<AlertDialogDescription>
						{confirm?.appointment.customer_name} — {confirm?.appointment.service_name}. {confirmation?.description}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>Back</AlertDialogCancel>
					<AlertDialogAction
						onClick={(e) => { e.preventDefault(); handleConfirm(); }}
						disabled={isPending}
						className={confirm?.kind === 'cancel' ? 'bg-destructive hover:bg-destructive/90' : undefined}
					>
						{isPending ? 'Processing...' : confirmation?.title}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);

	return { renderActions, dialog };
}
