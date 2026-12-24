'use client';

import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toastMutationError } from '@/libs/toast';
import { leadFromAnswers, leadSchema, type TSubmission } from '@/modules/page-builder/form-contracts';
import * as formApi from '@/modules/page-builder/ui/apis/form.api';
import { useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';

/** Keeps who sent a submission as a contact: the name, email and phone are found in the answers, and the admin checks them first */
export function SaveAsContact({ submission }: { submission: TSubmission }) {
	const [lead, setLead] = useState<ReturnType<typeof leadFromAnswers> | null>(null);
	const [problems, setProblems] = useState<Record<string, string>>({});
	const save = useContentMutation('forms', (input: { id: string; lead: ReturnType<typeof leadFromAnswers> }) => formApi.saveSubmissionAsContact(input.id, input.lead));

	if (!lead) {
		return (
			<Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => setLead(leadFromAnswers(submission.answers))}>
				<UserPlus className="size-3.5" />
				Save as contact
			</Button>
		);
	}

	const submit = () => {
		const checked = leadSchema.safeParse(lead);
		setProblems(checked.success ? {} : Object.fromEntries(checked.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
		if (!checked.success) return;

		save.mutate(
			{ id: submission.id, lead: checked.data },
			{
				onSuccess: ({ data }) => {
					toast.success(data?.existing ? 'Already a contact' : 'Contact saved', {
						description: data?.existing ? 'A contact with this email exists, so nothing was changed.' : `${checked.data.name} was added to your contacts.`,
					});
					setLead(null);
				},
				onError: (error) => toastMutationError(error),
			},
		);
	};

	const fields = [
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'email', label: 'Email', type: 'email' },
		{ key: 'phone', label: 'Phone', type: 'tel' },
	] as const;

	return (
		<div className="grid gap-3 rounded-md border p-3">
			{fields.map(({ key, label, type }) => (
				<Field key={key}>
					<FieldLabel htmlFor={`lead-${key}`}>{label}</FieldLabel>
					<Input id={`lead-${key}`} type={type} value={lead[key]} aria-invalid={!!problems[key]} onChange={(event) => setLead({ ...lead, [key]: event.target.value })} />
					<FieldError errors={problems[key] ? [{ message: problems[key] }] : []} />
				</Field>
			))}
			<div className="flex gap-2">
				<Button type="button" size="sm" onClick={submit} disabled={save.isPending}>
					Save contact
				</Button>
				<Button type="button" variant="ghost" size="sm" onClick={() => setLead(null)} disabled={save.isPending}>
					Cancel
				</Button>
			</div>
		</div>
	);
}
