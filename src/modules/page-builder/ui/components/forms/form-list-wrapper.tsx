'use client';

import { useState } from 'react';
import Link from 'next/link';
import { parseAsInteger, useQueryState } from 'nuqs';
import { ArrowDown, ArrowUp, Edit, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { CHOICE_TYPES, FIELD_TYPE_LABELS, FIELD_TYPES, formSchema, type TFieldType, type TFormField, type TFormListItem, type TFormRequest } from '@/modules/page-builder/form-contracts';
import * as formApi from '@/modules/page-builder/ui/apis/form.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useForms } from '@/modules/page-builder/ui/hooks/use-form';
import { DeleteDialog, LocaleField } from '../shared';

const newField = (): TFormField => ({ id: crypto.randomUUID(), type: 'text', label: '', required: false, options: [] });

function FieldEditor({ field, index, total, onChange, onMove, onRemove }: {
	field: TFormField;
	index: number;
	total: number;
	onChange: (field: TFormField) => void;
	onMove: (by: -1 | 1) => void;
	onRemove: () => void;
}) {
	const name = field.label || `field ${index + 1}`;

	return (
		<div className="grid gap-3 rounded-md border p-3">
			<div className="grid gap-3 sm:grid-cols-[1fr_180px]">
				<Input aria-label={`Label of field ${index + 1}`} placeholder="Label, e.g. Your name" value={field.label} onChange={(e) => onChange({ ...field, label: e.target.value })} />
				<Select value={field.type} onValueChange={(type) => type && onChange({ ...field, type: type as TFieldType })}>
					<SelectTrigger aria-label={`Type of ${name}`} className="w-full">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{FIELD_TYPES.map((type) => (
							<SelectItem key={type} value={type}>{FIELD_TYPE_LABELS[type]}</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			{CHOICE_TYPES.includes(field.type) && (
				<Textarea aria-label={`Options of ${name}, one per line`} placeholder="One option per line" rows={3} value={field.options.join('\n')} onChange={(e) => onChange({ ...field, options: e.target.value.split('\n') })} />
			)}
			{['text', 'textarea', 'select'].includes(field.type) && (
				<Label className="flex items-center gap-2 font-normal">
					<Switch checked={field.prefill === 'item'} onCheckedChange={(on) => onChange({ ...field, prefill: on ? 'item' : undefined })} />
					Fill with the item the visitor came from
				</Label>
			)}
			<div className="flex items-center justify-between gap-2">
				<Label className="flex items-center gap-2 font-normal">
					<Switch checked={field.required} onCheckedChange={(required) => onChange({ ...field, required })} />
					Required
				</Label>
				<div className="flex items-center">
					<Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>
						<ArrowUp className="size-4" />
					</Button>
					<Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>
						<ArrowDown className="size-4" />
					</Button>
					<Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" disabled={total === 1} onClick={onRemove} aria-label={`Remove ${name}`}>
						<Trash2 className="size-4" />
					</Button>
				</div>
			</div>
		</div>
	);
}

function FormDialog({ form, onClose }: { form: TFormListItem | null; onClose: () => void }) {
	const [values, setValues] = useState<TFormRequest>(() => ({
		name: form?.name ?? '',
		locale: (form?.locale ?? DEFAULT_CONTENT_LOCALE) as TContentLocale,
		fields: form?.fields ?? [newField()],
		submit_label: form?.submit_label ?? 'Send',
		success_message: form?.success_message ?? 'Thank you. We will get back to you soon.',
		notify_email: form?.notify_email ?? '',
		is_active: form?.is_active ?? true,
	}));
	const [error, setError] = useState('');
	const save = useContentMutation('forms', (data: TFormRequest) => (form ? formApi.updateForm(form.id, data) : formApi.createForm(data)));

	const set = <K extends keyof TFormRequest>(key: K, value: TFormRequest[K]) => {
		setValues((previous) => ({ ...previous, [key]: value }));
		setError('');
	};
	const move = (index: number, by: -1 | 1) => {
		const fields = [...values.fields];
		[fields[index], fields[index + by]] = [fields[index + by], fields[index]];
		set('fields', fields);
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		// Blank option lines are dropped, and only choice fields keep options
		const fields = values.fields.map((field) => ({ ...field, options: CHOICE_TYPES.includes(field.type) ? field.options.map((option) => option.trim()).filter(Boolean) : [] }));
		const parsed = formSchema.safeParse({ ...values, fields });
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		save.mutate(parsed.data, {
			onSuccess: () => {
				toast.success(form ? 'Form updated' : 'Form created');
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
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>{form ? 'Edit form' : 'Create form'}</DialogTitle>
				</DialogHeader>
				<form onSubmit={submit} noValidate className="grid gap-4">
					<div className="grid gap-2">
						<Label htmlFor="form_name">Name</Label>
						<Input id="form_name" placeholder="e.g. Contact us" value={values.name} onChange={(e) => set('name', e.target.value)} />
					</div>
					<LocaleField value={values.locale} onChange={(locale) => set('locale', locale)} />
					<div className="grid gap-2">
						<p className="text-sm font-medium">Fields</p>
						{values.fields.map((field, index) => (
							<FieldEditor
								key={field.id}
								field={field}
								index={index}
								total={values.fields.length}
								onChange={(next) => set('fields', values.fields.map((other) => (other.id === field.id ? next : other)))}
								onMove={(by) => move(index, by)}
								onRemove={() => set('fields', values.fields.filter((other) => other.id !== field.id))}
							/>
						))}
						<Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => set('fields', [...values.fields, newField()])}>
							<Plus className="size-4 mr-1.5" />
							Add field
						</Button>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="submit_label">Button label</Label>
						<Input id="submit_label" value={values.submit_label} onChange={(e) => set('submit_label', e.target.value)} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="success_message">Message after sending</Label>
						<Textarea id="success_message" rows={2} value={values.success_message} onChange={(e) => set('success_message', e.target.value)} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="notify_email">Email new submissions to</Label>
						<Input id="notify_email" type="email" placeholder="Leave empty to send nothing" value={values.notify_email} onChange={(e) => set('notify_email', e.target.value)} />
					</div>
					<Label className="flex items-center gap-2 font-normal">
						<Switch checked={values.is_active} onCheckedChange={(active) => set('is_active', active)} />
						Active
					</Label>
					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
						<Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save form'}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function FormListWrapper() {
	/** `'new'` opens an empty form */
	const [editing, setEditing] = useState<TFormListItem | 'new' | null>(null);
	const [deleting, setDeleting] = useState<TFormListItem | null>(null);
	const [keywords] = useQueryState('keywords');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));
	const canManage = useCan('menu.form.manage');
	const { data, isLoading, isError } = useForms();
	const remove = useContentMutation('forms', formApi.deleteForm);

	const found = (data?.data ?? []).filter((form) => form.name.toLowerCase().includes((keywords ?? '').toLowerCase()));

	const columns: Parameters<typeof DataTable<TFormListItem, unknown>>[0]['columns'] = [
		{
			accessorKey: 'name',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Form" />,
			cell: ({ row }) => (
				<div>
					<p className="font-medium">{row.original.name}</p>
					<p className="text-xs text-muted-foreground">{row.original.locale.toUpperCase()} · {row.original.fields.length} field(s)</p>
				</div>
			),
		},
		{
			accessorKey: 'submissions',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Submissions" />,
			cell: ({ row }) => (
				<Link href={`/gundala-admin/d/forms/${row.original.id}`} className="flex items-center gap-2 hover:underline" aria-label={`Open the submissions of ${row.original.name}`}>
					{row.original.submissions}
					{row.original.unread > 0 && <Badge>{row.original.unread} new</Badge>}
				</Link>
			),
		},
		{
			accessorKey: 'is_active',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
			cell: ({ row }) => <StatusBadge status={row.original.is_active ? 'active' : 'inactive'} />,
		},
		...(canManage
			? [
					{
						id: 'actions',
						header: 'Actions',
						enableSorting: false,
						cell: ({ row }: { row: { original: TFormListItem } }) => (
							<div className="flex items-center gap-1">
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(row.original)} aria-label={`Edit ${row.original.name}`}>
									<Edit className="size-4" />
								</Button>
								<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" onClick={() => setDeleting(row.original)} aria-label={`Delete ${row.original.name}`}>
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
			Add form
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: 'Forms' }]}
				title="Forms"
				description="Forms visitors fill in. Put one on a page with the Form element."
			/>
			<DataTable
				columns={columns}
				data={found.slice((page - 1) * limit, page * limit)}
				meta={{ limit, total: found.length }}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>
			{editing && <FormDialog form={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
			<DeleteDialog
				title="Delete form"
				target={deleting?.name ?? null}
				description={`Delete "${deleting?.name}"? Pages that show it will show nothing in its place. A form with submissions can only be switched off.`}
				busy={remove.isPending}
				onClose={() => setDeleting(null)}
				onConfirm={() =>
					remove.mutate(deleting!.id, {
						onSuccess: () => {
							toast.success('Form deleted');
							setDeleting(null);
						},
						onError: (err) => toastMutationError(err),
					})
				}
			/>
		</>
	);
}
