/** Forms visitors fill in on the public site, shared by the server and the UI */
import { z } from 'zod';
import { CONTENT_LOCALES } from '@/i18n/config';

export const FIELD_TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'date', 'select', 'radio', 'checkbox'] as const;
export type TFieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<TFieldType, string> = {
	text: 'Short text',
	textarea: 'Long text',
	email: 'Email',
	phone: 'Phone',
	number: 'Number',
	date: 'Date',
	select: 'Dropdown',
	radio: 'Single choice',
	checkbox: 'Checkbox',
};

export const CHOICE_TYPES: TFieldType[] = ['select', 'radio'];
const MAX_ANSWER = 5000;

export const formFieldSchema = z
	.object({
		id: z.string().min(1).max(64),
		type: z.enum(FIELD_TYPES),
		label: z.string().trim().min(1, 'Every field needs a label').max(150),
		required: z.boolean(),
		/** Only for the choice types */
		options: z.array(z.string().trim().min(1).max(150)).max(50),
		/** Filled with `?item=` from the address, when someone arrives from a listed item */
		prefill: z.literal('item').optional(),
	})
	.refine((field) => !CHOICE_TYPES.includes(field.type) || field.options.length > 0, { message: 'A choice field needs at least one option', path: ['options'] });

export type TFormField = z.infer<typeof formFieldSchema>;

export const formSchema = z.object({
	name: z.string().trim().min(1, 'Name is required').max(150),
	locale: z.enum(CONTENT_LOCALES),
	fields: z
		.array(formFieldSchema)
		.min(1, 'Add at least one field')
		.max(30)
		.refine((fields) => new Set(fields.map((field) => field.id)).size === fields.length, 'Field IDs must be unique'),
	submit_label: z.string().trim().min(1, 'The button needs a label').max(60),
	success_message: z.string().trim().min(1, 'Write what visitors see after sending').max(500),
	/** Empty means no email is sent */
	notify_email: z.union([z.literal(''), z.email('Invalid email address')]),
	is_active: z.boolean(),
});

export type TFormRequest = z.infer<typeof formSchema>;

export const submissionSchema = z.object({
	answers: z.record(z.string(), z.union([z.string(), z.boolean()])),
	/** The page it was sent from */
	page: z.string().max(300).optional(),
	/** Hidden from people; a filled one means a bot */
	website: z.string().max(200).optional(),
	cf_turnstile_token: z.string().optional(),
});

export type TSubmissionRequest = z.infer<typeof submissionSchema>;

/** What is kept of a person who sent a form: the admin checks it before it becomes a contact */
export const leadSchema = z.object({
	name: z.string().trim().min(1, 'Name is required').max(255),
	email: z.union([z.literal(''), z.email('Invalid email address').max(255)]).default(''),
	phone: z.string().trim().max(30).default(''),
});

export type TLeadRequest = z.input<typeof leadSchema>;

const NAME_LABEL = /\bname\b|\bnama\b/i;

/** The name, email and phone a submission holds, for the admin to check before saving it as a contact */
export function leadFromAnswers(answers: TAnswer[]): { name: string; email: string; phone: string } {
	const filled = answers.filter((answer) => answer.value.trim());
	const text = filled.filter((answer) => answer.type === 'text');

	return {
		name: (text.find((answer) => NAME_LABEL.test(answer.label)) ?? text[0])?.value.trim() ?? '',
		email: filled.find((answer) => answer.type === 'email')?.value.trim() ?? '',
		phone: filled.find((answer) => answer.type === 'phone')?.value.trim() ?? '',
	};
}

export const readStateSchema = z.object({ read: z.boolean() });

export type TFieldError = 'required' | 'email' | 'number' | 'date' | 'option' | 'too_long';

/** One answer as it was given, so later changes to the form do not rewrite what was sent */
export type TAnswer = { id: string; label: string; type: TFieldType; value: string };

/** Checks answers against a form. Unknown keys are dropped */
export function checkAnswers(fields: TFormField[], values: Record<string, string | boolean>) {
	const errors: Record<string, TFieldError> = {};
	const answers: TAnswer[] = [];

	for (const { id, label, type, required, options } of fields) {
		const raw = Object.hasOwn(values, id) ? values[id] : undefined;
		const value = type === 'checkbox' ? (raw === true ? 'Yes' : '') : typeof raw === 'string' ? raw.trim() : '';

		if (!value) {
			if (required) errors[id] = 'required';
		} else if (value.length > MAX_ANSWER) errors[id] = 'too_long';
		else if (type === 'email' && !z.email().safeParse(value).success) errors[id] = 'email';
		else if (type === 'number' && !Number.isFinite(Number(value))) errors[id] = 'number';
		else if (type === 'date' && !z.iso.date().safeParse(value).success) errors[id] = 'date';
		else if (CHOICE_TYPES.includes(type) && !options.includes(value)) errors[id] = 'option';

		answers.push({ id, label, type, value });
	}

	return { errors, answers };
}

/** Which submissions of a form the list shows */
export const SUBMISSION_STATUSES = ['read', 'unread'] as const;
export type TSubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/** A day as `YYYY-MM-DD`, which is how the list and the export name the ends of a period */
export const SUBMISSION_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type TForm = TFormRequest & { id: string; updated_at: string };
/** `unread` counts the submissions nobody has opened yet */
export type TFormListItem = TForm & { submissions: number; unread: number };

/** What visitors get: no recipient, no internal name */
export type TPublicForm = Pick<TForm, 'id' | 'locale' | 'fields' | 'submit_label' | 'success_message'>;

export type TSubmission = {
	id: string;
	form_id: string;
	form_name: string;
	answers: TAnswer[];
	page: string | null;
	read_at: string | null;
	created_at: string;
};
