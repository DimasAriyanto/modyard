'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, CircleCheck, Edit, LogIn, LogOut, ReceiptText, Undo2, type LucideIcon } from 'lucide-react';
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
import { EDITABLE_STATUSES, RENTAL_TRANSITIONS, type TRental, type TRentalAction } from '@/modules/rental/contracts';
import { useInvoiceRental, useRentalAction } from '@/modules/rental/ui/hooks/use-rental';

type TKind = TRentalAction | 'invoice';
type TRowAction = TKind | 'edit' | 'view_invoice';

const ROW_ACTIONS: Record<TRowAction, { label: string; icon: LucideIcon; destructive?: boolean }> = {
	edit: { label: 'Edit', icon: Edit },
	confirm: { label: 'Confirm', icon: CircleCheck },
	pickup: { label: 'Hand over', icon: LogOut },
	return: { label: 'Mark returned', icon: LogIn },
	cancel: { label: 'Cancel rental', icon: Ban, destructive: true },
	reopen: { label: 'Undo return', icon: Undo2 },
	invoice: { label: 'Create invoice', icon: ReceiptText },
	view_invoice: { label: 'Open invoice', icon: ReceiptText },
};

const CONFIRMATIONS: Record<TKind, { title: string; description: string; done: string }> = {
	confirm: { title: 'Confirm rental', description: 'Mark this booking as confirmed.', done: 'Rental confirmed' },
	pickup: { title: 'Hand over', description: 'The customer has received the items.', done: 'Rental is now out' },
	return: { title: 'Mark returned', description: 'The items are back today and free to book again.', done: 'Rental returned' },
	cancel: { title: 'Cancel rental', description: 'The items become free again. This cannot be undone.', done: 'Rental cancelled' },
	reopen: { title: 'Undo return', description: 'Put this rental back to out.', done: 'Return undone' },
	invoice: { title: 'Create invoice', description: 'A draft invoice is created for this rental.', done: 'Draft invoice created' },
};

function invoiceUrl(invoice: NonNullable<TRental['invoice']>) {
	const query = invoice.number ? `keywords=${encodeURIComponent(invoice.number)}` : `status=${invoice.status}`;

	return `/gundala-admin/d/invoice?${query}`;
}

function availableActions(rental: TRental, can: (permission: string) => boolean): TRowAction[] {
	const canManage = can('menu.rental.manage');
	const hasInvoice = rental.invoice && rental.invoice.status !== 'void';
	// The server has the final word; this only hides what is obviously too early
	const upcoming = rental.start_date > dayjs().tz(getAppTimezone()).format('YYYY-MM-DD');

	const statusActions = (Object.keys(RENTAL_TRANSITIONS) as TRentalAction[]).filter(
		(action) => RENTAL_TRANSITIONS[action].from.includes(rental.status) && !(upcoming && action === 'pickup'),
	);

	const actions: TRowAction[] = canManage
		? [...(EDITABLE_STATUSES.includes(rental.status) ? ['edit' as const] : []), ...statusActions]
		: [];

	if (hasInvoice && can('menu.invoice.view')) actions.push('view_invoice');
	if (!hasInvoice && rental.status !== 'cancelled' && canManage && can('menu.invoice.manage')) actions.push('invoice');

	return actions;
}

/** The buttons for one rental plus their confirmation. `onEdit` opens the booking form */
export function useRentalActions(onEdit: (rental: TRental) => void) {
	const [confirm, setConfirm] = useState<{ kind: TKind; rental: TRental } | null>(null);
	const router = useRouter();
	const { role, permissions } = useAuthContext();
	const can = (permission: string) => role === 'admin' || (permissions ?? []).includes(permission);

	const close = () => setConfirm(null);
	const actionMutation = useRentalAction({ onSuccess: close });
	const invoiceMutation = useInvoiceRental({ onSuccess: close });
	const isPending = actionMutation.isPending || invoiceMutation.isPending;

	const run = (action: TRowAction, rental: TRental) => {
		if (action === 'edit') onEdit(rental);
		else if (action === 'view_invoice') {
			if (rental.invoice) router.push(invoiceUrl(rental.invoice));
		} else setConfirm({ kind: action, rental });
	};

	const handleConfirm = async () => {
		if (!confirm) return;
		const { kind, rental } = confirm;
		try {
			if (kind === 'invoice') await invoiceMutation.mutateAsync(rental.id);
			else await actionMutation.mutateAsync({ id: rental.id, action: kind });
			toast.success(CONFIRMATIONS[kind].done);
		} catch (err) {
			toastMutationError(err);
		}
	};

	const renderActions = (rental: TRental) => (
		<div className="flex items-center gap-1">
			{availableActions(rental, can).map((action) => {
				const { label, icon: ActionIcon, destructive } = ROW_ACTIONS[action];
				return (
					<Button
						key={action}
						variant="ghost"
						size="sm"
						onClick={() => run(action, rental)}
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
						{confirm?.rental.customer_name} — {confirm?.rental.unit_name}. {confirmation?.description}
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
