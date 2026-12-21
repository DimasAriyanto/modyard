'use client';

import { useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { ArrowRight, Edit, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { redirectSchema, type TRedirect, type TRedirectRequest } from '@/modules/page-builder/redirect-contracts';
import * as redirectApi from '@/modules/page-builder/ui/apis/redirect.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useRedirects } from '@/modules/page-builder/ui/hooks/use-redirect';
import { DeleteDialog, LocaleField } from '../shared';

function RedirectDialog({ redirect, onClose }: { redirect: TRedirect | null; onClose: () => void }) {
	const [values, setValues] = useState<TRedirectRequest>(() => ({
		locale: (redirect?.locale ?? DEFAULT_CONTENT_LOCALE) as TContentLocale,
		from_path: redirect?.from_path ?? '',
		to_path: redirect?.to_path ?? '',
		permanent: redirect?.permanent ?? true,
	}));
	const [error, setError] = useState('');
	const save = useContentMutation('redirects', (data: TRedirectRequest) => (redirect ? redirectApi.updateRedirect(redirect.id, data) : redirectApi.createRedirect(data)));

	const set = <K extends keyof TRedirectRequest>(key: K, value: TRedirectRequest[K]) => {
		setValues((previous) => ({ ...previous, [key]: value }));
		setError('');
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const parsed = redirectSchema.safeParse(values);
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		save.mutate(parsed.data, {
			onSuccess: () => {
				toast.success(redirect ? 'Redirect updated' : 'Redirect created', { description: `${parsed.data.from_path} now leads to ${parsed.data.to_path}.` });
				onClose();
			},
			onError: (err) => {
				setError(getErrorMessage(err));
				toastMutationError(err);
			},
		});
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{redirect ? 'Edit redirect' : 'Add redirect'}</DialogTitle>
					<DialogDescription>Visitors who open the old address are sent to the new one.</DialogDescription>
				</DialogHeader>
				<form onSubmit={submit} noValidate className="grid gap-4">
					<LocaleField value={values.locale} onChange={(locale) => set('locale', locale)} />
					<div className="grid gap-2">
						<Label htmlFor="from_path">Old address</Label>
						<Input id="from_path" placeholder="/about-us" value={values.from_path} onChange={(e) => set('from_path', e.target.value)} />
						<p className="text-xs text-muted-foreground">Without the language. A post is at /posts/its-address.</p>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="to_path">New address</Label>
						<Input id="to_path" placeholder="/about or https://example.com" value={values.to_path} onChange={(e) => set('to_path', e.target.value)} />
					</div>
					<Label className="flex items-start gap-2 font-normal">
						<Switch checked={values.permanent} onCheckedChange={(permanent) => set('permanent', permanent)} />
						<span>
							Permanent
							<span className="block text-xs text-muted-foreground">Search engines replace the old address with the new one. Switch off for a short-term move.</span>
						</span>
					</Label>
					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
						<Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save redirect'}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function RedirectListWrapper() {
	/** `'new'` opens an empty form */
	const [editing, setEditing] = useState<TRedirect | 'new' | null>(null);
	const [deleting, setDeleting] = useState<TRedirect | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));
	const canManage = useCan('menu.redirect.manage');
	const { data, isLoading, isError } = useRedirects(keywords ?? '');
	const remove = useContentMutation('redirects', redirectApi.deleteRedirect);

	const found = data?.data ?? [];

	const columns: Parameters<typeof DataTable<TRedirect, unknown>>[0]['columns'] = [
		{
			accessorKey: 'from_path',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Redirect" />,
			cell: ({ row }) => (
				<div className="flex flex-wrap items-center gap-2">
					<span className="font-medium">{row.original.from_path}</span>
					<ArrowRight className="size-4 text-muted-foreground" aria-label="leads to" />
					<span>{row.original.to_path}</span>
				</div>
			),
		},
		{ accessorKey: 'locale', header: 'Language', enableSorting: false, cell: ({ row }) => row.original.locale.toUpperCase() },
		{
			accessorKey: 'permanent',
			header: 'Type',
			enableSorting: false,
			cell: ({ row }) => (
				<div className="flex items-center gap-2">
					<span>{row.original.permanent ? 'Permanent' : 'Temporary'}</span>
					{row.original.is_automatic && <Badge variant="secondary">Automatic</Badge>}
				</div>
			),
		},
		...(canManage
			? [
					{
						id: 'actions',
						header: 'Actions',
						enableSorting: false,
						cell: ({ row }: { row: { original: TRedirect } }) => (
							<div className="flex items-center gap-1">
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(row.original)} aria-label={`Edit the redirect from ${row.original.from_path}`}>
									<Edit className="size-4" />
								</Button>
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" onClick={() => setDeleting(row.original)} aria-label={`Delete the redirect from ${row.original.from_path}`}>
									<Trash2 className="size-4" />
								</Button>
							</div>
						),
					},
				]
			: []),
	];

	const Actions = () => (
		<Button size="sm" onClick={() => setEditing('new')}>
			<Plus className="size-4 mr-1.5" />
			Add redirect
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: 'Redirects' }]}
				title="Redirects"
				description="Send visitors from an old address to a new one. When a published page or post changes its address, one is added for you."
			/>
			<DataTable
				columns={columns}
				data={found.slice((page - 1) * limit, page * limit)}
				meta={{ limit, total: found.length }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>
			{editing && <RedirectDialog redirect={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
			<DeleteDialog
				title="Delete redirect"
				target={deleting?.from_path ?? null}
				description={`Delete the redirect from "${deleting?.from_path}"? Visitors who still use that address will see a "not found" page.`}
				busy={remove.isPending}
				onClose={() => setDeleting(null)}
				onConfirm={() =>
					remove.mutate(deleting!.id, {
						onSuccess: () => {
							toast.success('Redirect deleted');
							setDeleting(null);
						},
						onError: (err) => toastMutationError(err),
					})
				}
			/>
		</>
	);
}
