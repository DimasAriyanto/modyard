import { recordAudit } from '@/server/audit';
import { leadCaptured } from '@/server/lead-events';
import { db } from '@/server/databases/client';
import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { emailService } from '@/server/services/email.service';
import { escapeHtml } from '@/libs/escape-html';
import { checkAnswers, type TFormRequest, type TPublicForm, type TSubmissionRequest } from '../form-contracts';
import { MAX_EXPORT_ROWS, submissionsCsv } from '../submission-csv';
import { formRepository, type TSubmissionFilter } from './form-repository';

type TFormRow = NonNullable<Awaited<ReturnType<typeof formRepository.findById>>>;

const present = <T extends TFormRow>(form: T) => ({ ...form, locale: form.locale as TFormRequest['locale'], notify_email: form.notify_email ?? '' });

export const formService = {
	async getAll() {
		return (await formRepository.findAll()).map(present);
	},

	async getById(id: string) {
		return present(await this.require(id));
	},

	/** The form as visitors see it, or nothing when it is switched off or gone */
	async getPublic(id: string): Promise<TPublicForm | null> {
		const form = await formRepository.findById(id);
		if (!form?.is_active) return null;

		const { locale, fields, submit_label, success_message } = present(form);

		return { id, locale, fields, submit_label, success_message };
	},

	async create(data: TFormRequest & { created_by?: string }) {
		return present(await formRepository.create({ ...data, notify_email: data.notify_email || null }));
	},

	async update(id: string, data: TFormRequest & { updated_by?: string }) {
		await this.require(id);

		return present(await formRepository.update(id, { ...data, notify_email: data.notify_email || null }));
	},

	async delete(id: string) {
		await this.require(id);
		if ((await formRepository.countSubmissions(id)) > 0) {
			throw new ConflictError('This form has submissions. Switch it off instead, or delete them first.');
		}

		await formRepository.delete(id);
	},

	async submit(id: string, data: TSubmissionRequest) {
		const form = await formRepository.findById(id);
		if (!form?.is_active) throw new NotFoundError('Form');
		// A bot fills every field. It is told it worked, and nothing is kept
		if (data.website) return;

		const { errors, answers } = checkAnswers(form.fields, data.answers);
		if (Object.keys(errors).length > 0) {
			throw new ValidationError('Please check the form', Object.fromEntries(Object.entries(errors).map(([field, code]) => [field, [code]])));
		}

		await formRepository.addSubmission({ form_id: id, answers, page: data.page ?? null });
		// Not awaited: a slow or broken mail server must not fail or delay the visitor
		if (form.notify_email) void notify(form.notify_email, form.name, answers);
	},

	getSubmissions: (options: Parameters<typeof formRepository.findSubmissions>[0]) => formRepository.findSubmissions(options),

	/** The submissions of a form, narrowed like the list, as CSV; who took them out is kept in the audit log */
	async exportSubmissions(id: string, filter: Omit<TSubmissionFilter, 'formId'>) {
		const form = await this.require(id);
		const batch = 500;
		const { total } = await formRepository.findSubmissions({ page: 1, limit: 1, ...filter, formId: id });
		if (total > MAX_EXPORT_ROWS) throw new ConflictError(`That is ${total} submissions and an export holds ${MAX_EXPORT_ROWS} at most. Narrow it down by period first.`);

		const rows = [];
		for (let page = 1; rows.length < total; page++) {
			const { rows: part } = await formRepository.findSubmissions({ page, limit: batch, ...filter, formId: id });
			if (part.length === 0) break;
			rows.push(...part);
		}

		await db.transaction((tx) => recordAudit(tx, { entity: 'form', entityId: id, action: 'export', after: { name: form.name, rows: rows.length, ...filter } }));

		return { name: form.name, csv: submissionsCsv(form.fields, rows) };
	},

	/** Whether a module that keeps contacts is installed, which decides if a submission can be saved as one */
	canSaveAsContact: () => leadCaptured.hasHandlers(),

	/** Keeps who sent a submission as a contact, or finds the contact that has this email already */
	async saveAsContact(submissionId: string, lead: { name: string; email: string; phone: string }, actor: { id: string; isAdmin: boolean }) {
		const submission = await formRepository.findSubmission(submissionId);
		if (!submission) throw new NotFoundError('Submission');
		if (!leadCaptured.hasHandlers()) throw new ConflictError('No module that keeps contacts is installed');

		const saved: { contactId: string | null; existing: boolean } = { contactId: null, existing: false };
		await db.transaction(async (tx) => {
			await leadCaptured.emit(tx, { lead: { name: lead.name, email: lead.email || null, phone: lead.phone || null, source: `the "${submission.form_name}" form` }, actor, saved });
			if (!saved.contactId) throw new ConflictError('The contact could not be saved');
			await recordAudit(tx, { entity: 'form_submission', entityId: submissionId, action: 'save-as-contact', after: { contact_id: saved.contactId, existing: saved.existing } });
		});

		return { contact_id: saved.contactId as string, existing: saved.existing };
	},

	async setRead(id: string, read: boolean) {
		if (!(await formRepository.setRead(id, read))) throw new NotFoundError('Submission');
	},

	async deleteSubmission(id: string) {
		if (!(await formRepository.deleteSubmission(id))) throw new NotFoundError('Submission');
	},

	async require(id: string) {
		const form = await formRepository.findById(id);
		if (!form) throw new NotFoundError('Form');

		return form;
	},
};

async function notify(to: string, formName: string, answers: { label: string; value: string }[]) {
	if (!process.env.MAIL_HOST) return;

	const rows = answers.map(({ label, value }) => `<p><strong>${escapeHtml(label)}</strong><br>${escapeHtml(value || '-').replace(/\n/g, '<br>')}</p>`).join('');

	await emailService.send({
		to,
		subject: `New submission: ${formName}`,
		html: `<h2>${escapeHtml(formName)}</h2>${rows}`,
		text: answers.map(({ label, value }) => `${label}: ${value || '-'}`).join('\n'),
	});
}
