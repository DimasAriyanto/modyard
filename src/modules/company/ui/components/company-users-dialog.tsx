'use client';

import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { MultiSelect } from '@/components/ui/multi-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useRoles } from '@/features/role/hooks/use-role';
import { useUsers } from '@/features/user/hooks/use-user';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import type { TCompany, TCompanyUser } from '@/modules/company/contracts';
import { useCompanyUsers, useSaveCompanyUsers } from '@/modules/company/ui/hooks/use-company';

type TRow = { user_id: string; is_default: boolean; role_ids: string[] };

/** Who may work in a company, and the roles they have there on top of the roles they have everywhere */
export function CompanyUsersDialog({ company, onClose }: { company: TCompany; onClose: () => void }) {
	const members = useCompanyUsers(company.id);

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Users of {company.name}</DialogTitle>
					<DialogDescription>
						Choose who may work in this company. A role given here counts only in this company; roles given on the user apply everywhere.
					</DialogDescription>
				</DialogHeader>
				{members.isLoading ? (
					<Skeleton className="h-40 w-full" />
				) : members.isError ? (
					<p className="text-destructive text-sm">The users could not be loaded.</p>
				) : (
					// Mounted once the members are known, so the form starts from them
					<UsersForm company={company} members={members.data?.data ?? []} onClose={onClose} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function UsersForm({ company, members, onClose }: { company: TCompany; members: TCompanyUser[]; onClose: () => void }) {
	const [rows, setRows] = useState<TRow[]>(() => members.map(({ user_id, is_default, role_ids }) => ({ user_id, is_default, role_ids })));
	const [error, setError] = useState('');
	const save = useSaveCompanyUsers(company.id);

	const users = useUsers({ limit: 100 }).data?.data ?? [];
	const roles = useRoles({ limit: 100 }).data?.data ?? [];
	const roleOptions = roles.filter((role) => !role.is_admin).map((role) => ({ value: role.id, label: role.name }));
	const emailOf = (id: string) => users.find((user) => user.id === id)?.email ?? members.find((member) => member.user_id === id)?.email ?? id;
	const nameOf = (id: string) => users.find((user) => user.id === id)?.name ?? members.find((member) => member.user_id === id)?.name ?? null;
	const available = users.filter((user) => !rows.some((row) => row.user_id === user.id));

	const change = (id: string, patch: Partial<TRow>) => {
		setRows((current) => current.map((row) => (row.user_id === id ? { ...row, ...patch } : patch.is_default ? { ...row, is_default: false } : row)));
		setError('');
	};

	const submit = async () => {
		try {
			await save.mutateAsync({ users: rows });
			toast.success('Users updated');
			onClose();
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<div className="grid gap-4">
			{rows.length === 0 ? (
				<EmptyState title="No users yet" description="Add a user to let them work in this company." className="rounded-md border border-dashed" />
			) : (
				<ul className="divide-y rounded-md border">
					{rows.map((row) => (
						<li key={row.user_id} className="grid gap-3 p-3 sm:grid-cols-[1fr_220px_auto] sm:items-center">
							<div className="min-w-0">
								<p className="truncate text-sm font-medium">{nameOf(row.user_id) ?? emailOf(row.user_id)}</p>
								<p className="text-muted-foreground truncate text-xs">{emailOf(row.user_id)}</p>
							</div>
							<MultiSelect
								options={roleOptions}
								value={row.role_ids}
								onValueChange={(role_ids) => change(row.user_id, { role_ids })}
								placeholder="No role here"
								searchPlaceholder="Search roles..."
								maxDisplay={2}
								disabled={save.isPending}
							/>
							<div className="flex items-center justify-between gap-3 sm:justify-end">
								<label className="flex items-center gap-2 text-xs">
									<Switch checked={row.is_default} onCheckedChange={(checked) => change(row.user_id, { is_default: checked })} disabled={save.isPending} />
									Default
								</label>
								<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive/80 h-8 w-8 p-0" onClick={() => setRows((current) => current.filter((item) => item.user_id !== row.user_id))} aria-label={`Remove ${emailOf(row.user_id)}`}>
									<Trash2 className="size-4" />
								</Button>
							</div>
						</li>
					))}
				</ul>
			)}

			<Select value="" onValueChange={(id) => setRows((current) => [...current, { user_id: id, is_default: false, role_ids: [] }])} disabled={save.isPending || available.length === 0}>
				<SelectTrigger aria-label="Add a user">
					<SelectValue placeholder={available.length ? 'Add a user...' : 'Everyone has been added'} />
				</SelectTrigger>
				<SelectContent>
					{available.map((user) => (
						<SelectItem key={user.id} value={user.id}>
							{user.name ? `${user.name} · ${user.email}` : user.email}
						</SelectItem>
					))}
				</SelectContent>
			</Select>

			{error && <p className="text-destructive text-sm">{error}</p>}
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
					Cancel
				</Button>
				<Button type="button" onClick={submit} disabled={save.isPending}>
					{save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
					Save
				</Button>
			</DialogFooter>
		</div>
	);
}
