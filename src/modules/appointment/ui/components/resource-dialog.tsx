'use client';

import { CompanyScopeSwitch } from '@/modules/company/ui/public';
import { useState } from 'react';
import { Edit, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BusinessHoursInput } from '@/components/business-hours-input';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { WEEKDAYS, type TBusinessHour } from '@/contracts';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { resourceRequestSchema, type TResource } from '@/modules/appointment/contracts';
import { useDeleteResource, useResources, useSaveResource } from '@/modules/appointment/ui/hooks/use-appointment';

const defaultHours = (): TBusinessHour[] =>
	WEEKDAYS.map((day) => ({ day, is_closed: day === 'sunday', open_time: '09:00', close_time: '18:00' }));

/** Fills in days the saved hours do not list, as closed, so the form shows what the server enforces */
const fullWeek = (hours: TBusinessHour[]): TBusinessHour[] =>
	WEEKDAYS.map((day) => hours.find((row) => row.day === day) ?? { day, is_closed: true, open_time: '09:00', close_time: '18:00' });

export function ResourceDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>Resources</DialogTitle>
					<DialogDescription>Staff, rooms or fields that take one booking at a time.</DialogDescription>
				</DialogHeader>
				<ResourceManager />
			</DialogContent>
		</Dialog>
	);
}

function ResourceManager() {
	/** `'new'` opens an empty form */
	const [editing, setEditing] = useState<TResource | 'new' | null>(null);
	const { data, isLoading, isError } = useResources();
	const deleteMutation = useDeleteResource();
	const resources = data?.data ?? [];

	const handleDelete = async (id: string) => {
		try {
			await deleteMutation.mutateAsync(id);
			toast.success('Resource deleted');
		} catch (err) {
			toastMutationError(err);
		}
	};

	if (editing) {
		return <ResourceForm resource={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />;
	}

	return (
		<div className="grid gap-3">
			{isLoading ? (
				<Skeleton className="h-24 w-full" />
			) : isError ? (
				<p className="text-sm text-destructive">Failed to load resources.</p>
			) : resources.length === 0 ? (
				<p className="text-sm text-muted-foreground">No resources yet.</p>
			) : (
				<div className="divide-y rounded-md border">
					{resources.map((resource) => (
						<div key={resource.id} className="flex items-center justify-between gap-3 p-3">
							<div className="min-w-0">
								<p className="truncate text-sm font-medium">{resource.name}</p>
								{resource.description && <p className="truncate text-xs text-muted-foreground">{resource.description}</p>}
							</div>
							<div className="flex items-center gap-1">
								{!resource.is_active && <StatusBadge status="inactive" />}
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(resource)} aria-label={`Edit ${resource.name}`}>
									<Edit className="size-4" />
								</Button>
								<ConfirmDialog
									trigger={
										<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" aria-label={`Delete ${resource.name}`}>
											<Trash2 className="size-4" />
										</Button>
									}
									title="Delete resource"
									description={`Delete "${resource.name}"? A resource with appointments can only be deactivated.`}
									confirmLabel="Delete"
									onConfirm={() => handleDelete(resource.id)}
								/>
							</div>
						</div>
					))}
				</div>
			)}
			<Button variant="outline" size="sm" className="justify-self-start" onClick={() => setEditing('new')}>
				<Plus className="size-4 mr-1.5" />
				Add resource
			</Button>
		</div>
	);
}

function ResourceForm({ resource, onClose }: { resource: TResource | null; onClose: () => void }) {
	const [name, setName] = useState(resource?.name ?? '');
	const [description, setDescription] = useState(resource?.description ?? '');
	const [hours, setHours] = useState(() => (resource ? fullWeek(resource.hours) : defaultHours()));
	const [isActive, setIsActive] = useState(resource?.is_active ?? true);
	const [companyId, setCompanyId] = useState<string | null>(resource?.company_id ?? null);
	const [error, setError] = useState('');
	const saveMutation = useSaveResource({ onSuccess: onClose });
	const isLoading = saveMutation.isPending;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const parsed = resourceRequestSchema.safeParse({ name, description, hours, is_active: isActive, company_id: companyId });
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			await saveMutation.mutateAsync({ id: resource?.id ?? null, data: parsed.data });
			toast.success(resource ? 'Resource updated' : 'Resource added');
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="grid gap-4">
			<div className="grid gap-2">
				<Label htmlFor="resource_name">Name</Label>
				<Input id="resource_name" placeholder="e.g. Room 1, Dr. Sari, Field A" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} disabled={isLoading} />
			</div>
			<div className="grid gap-2">
				<Label htmlFor="resource_description">Description</Label>
				<Input id="resource_description" value={description} onChange={(e) => setDescription(e.target.value)} disabled={isLoading} />
			</div>
			<div className="grid gap-2">
				<Label>Opening hours</Label>
				<BusinessHoursInput value={hours} onChange={(value) => { setHours(value); setError(''); }} disabled={isLoading} />
			</div>
			<label className="flex items-center gap-2 text-sm">
				<Switch checked={isActive} onCheckedChange={setIsActive} disabled={isLoading} />
				Active
			</label>
			<CompanyScopeSwitch value={companyId} onChange={setCompanyId} disabled={isLoading} />
			{error && <p className="text-sm text-destructive">{error}</p>}
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
					Back
				</Button>
				<Button type="submit" disabled={isLoading}>
					{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
					Save resource
				</Button>
			</DialogFooter>
		</form>
	);
}
