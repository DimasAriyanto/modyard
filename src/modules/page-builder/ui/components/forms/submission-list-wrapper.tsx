'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { format, parse } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { Eye, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DateRangePickerWithSidebar } from '@/components/ui/date-range-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import dayjs from '@/libs/dayjs';
import { toastMutationError } from '@/libs/toast';
import { SUBMISSION_STATUSES, type TSubmission } from '@/modules/page-builder/form-contracts';
import * as formApi from '@/modules/page-builder/ui/apis/form.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useForms, useLeadTarget, useSubmissions } from '@/modules/page-builder/ui/hooks/use-form';
import { DeleteDialog } from '../shared';
import { ExportSubmissionsButton } from './export-submissions-button';
import { SaveAsContact } from './save-as-contact';

const DAY_FORMAT = 'yyyy-MM-dd';
/** The status choice that means no narrowing */
const ALL = 'all';
const when = (value: string) => dayjs(value).format('D MMM YYYY HH:mm');
/** The first answers stand for the submission in the list */
const summary = (submission: TSubmission) => submission.answers.map((answer) => answer.value).filter(Boolean).slice(0, 2).join(' · ');

/** What visitors sent through one form, which the address names */
export function SubmissionListWrapper() {
	const { id: formId } = useParams<{ id: string }>();
	const [open, setOpen] = useState<TSubmission | null>(null);
	const [deleting, setDeleting] = useState<TSubmission | null>(null);
	const [status, setStatus] = useQueryState('status', parseAsStringLiteral(SUBMISSION_STATUSES));
	const [from, setFrom] = useQueryState('from', parseAsString);
	const [to, setTo] = useQueryState('to', parseAsString);
	const [keywords] = useQueryState('keywords');
	const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));
	const canManage = useCan('menu.form.manage');
	const canExport = useCan('menu.form.export');
	const leadTarget = useLeadTarget();
	const canSaveContact = canManage && !!leadTarget.data?.data?.available;
	const filter = { ...(status && { status }), ...(from && { from }), ...(to && { to }), ...(keywords && { search: keywords }) };
	const formName = useForms().data?.data?.find((form) => form.id === formId)?.name;
	const { data, isLoading, isError } = useSubmissions({ page, limit, form_id: formId, ...filter });
	const markRead = useContentMutation('forms', (input: { id: string; read: boolean }) => formApi.setSubmissionRead(input.id, input.read));
	const remove = useContentMutation('forms', formApi.deleteSubmission);

	const view = (submission: TSubmission) => {
		setOpen(submission);
		if (canManage && !submission.read_at) markRead.mutate({ id: submission.id, read: true });
	};

	const columns: Parameters<typeof DataTable<TSubmission, unknown>>[0]['columns'] = [
		{
			id: 'answers',
			header: 'Response',
			enableSorting: false,
			cell: ({ row }) => (
				<div className="max-w-[360px]">
					<p className="flex items-center gap-2 font-medium">
						<span className="truncate">{summary(row.original) || 'No answers'}</span>
						{!row.original.read_at && <Badge>New</Badge>}
					</p>
				</div>
			),
		},
		{
			accessorKey: 'created_at',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Sent" />,
			cell: ({ row }) => <span className="text-sm whitespace-nowrap">{when(row.original.created_at)}</span>,
		},
		{
			id: 'actions',
			header: 'Actions',
			enableSorting: false,
			cell: ({ row }) => (
				<div className="flex items-center gap-1">
					<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => view(row.original)} aria-label="Read submission">
						<Eye className="size-4" />
					</Button>
					{canManage && (
						<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive/80" onClick={() => setDeleting(row.original)} aria-label="Delete submission">
							<Trash2 className="size-4" />
						</Button>
					)}
				</div>
			),
		},
	];

	const period: DateRange | undefined = from && to ? { from: parse(from, DAY_FORMAT, new Date()), to: parse(to, DAY_FORMAT, new Date()) } : undefined;
	const Filters = () => (
		<>
			<Select
				value={status ?? ALL}
				onValueChange={(next) => {
					setStatus(next === ALL ? null : (next as (typeof SUBMISSION_STATUSES)[number]));
					setPage(null);
				}}
			>
				<SelectTrigger className="h-8 w-[130px]" aria-label="Status">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={ALL}>All statuses</SelectItem>
					{SUBMISSION_STATUSES.map((value) => (
						<SelectItem key={value} value={value}>
							{value === 'read' ? 'Read' : 'Unread'}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<DateRangePickerWithSidebar
				date={period}
				noFilterLabel="Any date"
				onDateChange={(range) => {
					setFrom(range?.from && range.to ? format(range.from, DAY_FORMAT) : null);
					setTo(range?.from && range.to ? format(range.to, DAY_FORMAT) : null);
					setPage(null);
				}}
			/>
		</>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: 'Forms', href: '/gundala-admin/d/forms' }, { label: formName ?? 'Submissions' }]}
				title={formName ? `${formName}: submissions` : 'Submissions'}
				description="What visitors sent through this form."
			/>
			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				FilterComp={Filters}
				ExportComp={canExport ? () => <ExportSubmissionsButton formId={formId} filter={filter} /> : undefined}
				isError={isError}
				isLoading={isLoading}
			/>
			<Dialog open={!!open} onOpenChange={(next) => !next && setOpen(null)}>
				<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
					<DialogHeader>
						<DialogTitle>{open?.form_name}</DialogTitle>
					</DialogHeader>
					{open && (
						<div className="grid gap-3">
							<p className="text-xs text-muted-foreground">
								{when(open.created_at)}
								{open.page && ` · from ${open.page}`}
							</p>
							{/* Always as text: this is whatever a visitor typed */}
							{open.answers.map((answer) => (
								<div key={answer.id}>
									<p className="text-sm font-medium">{answer.label}</p>
									<p className="text-sm break-words whitespace-pre-line text-muted-foreground">{answer.value || '-'}</p>
								</div>
							))}
							{canSaveContact && <SaveAsContact key={open.id} submission={open} />}
						</div>
					)}
				</DialogContent>
			</Dialog>
			<DeleteDialog
				title="Delete submission"
				target={deleting?.id ?? null}
				description="Delete this submission? This cannot be undone."
				busy={remove.isPending}
				onClose={() => setDeleting(null)}
				onConfirm={() =>
					remove.mutate(deleting!.id, {
						onSuccess: () => {
							toast.success('Submission deleted');
							setDeleting(null);
						},
						onError: (err) => toastMutationError(err),
					})
				}
			/>
		</>
	);
}
