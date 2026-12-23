/** Demo forms for different kinds of business, each with a few made-up submissions */
import { checkAnswers, type TFieldType, type TFormField, type TFormRequest } from '../form-contracts';
import { formRepository } from './form-repository';
import { formService } from './form-service';

type TDemoForm = Pick<TFormRequest, 'name' | 'fields' | 'submit_label' | 'success_message'> & {
	is_active?: boolean;
	/** Values by field ID. `read` marks one that was already opened */
	submissions: { values: Record<string, string | boolean>; read?: boolean }[];
};

const field = (id: string, type: TFieldType, label: string, required = true, options: string[] = []): TFormField => ({ id, type, label, required, options });

const DEMO_FORMS: TDemoForm[] = [
	{
		name: 'Contact us',
		fields: [field('name', 'text', 'Your name'), field('email', 'email', 'Email'), field('message', 'textarea', 'Message')],
		submit_label: 'Send message',
		success_message: 'Thank you. We will get back to you soon.',
		submissions: [
			{ values: { name: 'Alex Morgan', email: 'alex.morgan@example.com', message: 'Are you open on public holidays?' } },
			{ values: { name: 'Sam Rivera', email: 'sam.rivera@example.com', message: 'Please send me your price list.' }, read: true },
		],
	},
	{
		name: 'Rental enquiry',
		fields: [
			field('name', 'text', 'Full name'),
			field('phone', 'phone', 'Phone or WhatsApp'),
			field('item', 'select', 'What would you like to rent?', true, ['Scooter', 'Car', 'Camera', 'Camping set']),
			field('start', 'date', 'Start date'),
			field('end', 'date', 'Return date'),
			field('delivery', 'checkbox', 'Deliver to my address', false),
			field('notes', 'textarea', 'Anything else?', false),
		],
		submit_label: 'Ask to rent',
		success_message: 'Thank you. We will confirm availability by phone.',
		submissions: [
			{ values: { name: 'Jordan Lee', phone: '+62 812 0000 0001', item: 'Scooter', start: '2027-01-05', end: '2027-01-08', delivery: true, notes: 'Two helmets, please.' } },
			{ values: { name: 'Casey Tan', phone: '+62 812 0000 0002', item: 'Camera', start: '2027-01-12', end: '2027-01-13' } },
		],
	},
	{
		name: 'Appointment request',
		fields: [
			field('name', 'text', 'Full name'),
			field('phone', 'phone', 'Phone'),
			field('service', 'radio', 'Service', true, ['Consultation', 'Haircut', 'Massage']),
			field('date', 'date', 'Preferred date'),
			field('time', 'select', 'Preferred time', true, ['Morning', 'Afternoon', 'Evening']),
		],
		submit_label: 'Request appointment',
		success_message: 'Thank you. We will confirm your time shortly.',
		submissions: [{ values: { name: 'Riley Brooks', phone: '+62 812 0000 0003', service: 'Massage', date: '2027-01-09', time: 'Afternoon' } }],
	},
	{
		name: 'Event registration',
		fields: [
			field('name', 'text', 'Full name'),
			field('email', 'email', 'Email'),
			field('organisation', 'text', 'Company or community', false),
			field('seats', 'number', 'Number of seats'),
			field('agree', 'checkbox', 'I agree to be contacted about this event'),
		],
		submit_label: 'Register',
		success_message: 'You are registered. See you there.',
		submissions: [
			{ values: { name: 'Taylor Quinn', email: 'taylor.quinn@example.com', organisation: 'Riverside Club', seats: '3', agree: true }, read: true },
			{ values: { name: 'Morgan Hale', email: 'morgan.hale@example.com', seats: '1', agree: true } },
		],
	},
	{
		name: 'Feedback',
		fields: [
			field('rating', 'radio', 'How was your visit?', true, ['Great', 'Fine', 'Poor']),
			field('comment', 'textarea', 'Tell us more', false),
			field('email', 'email', 'Email, if you want a reply', false),
		],
		submit_label: 'Send feedback',
		success_message: 'Thank you for your feedback.',
		submissions: [{ values: { rating: 'Great', comment: 'Quick service and friendly staff.' } }, { values: { rating: 'Fine' }, read: true }],
	},
	{
		name: 'Job application (closed)',
		fields: [field('name', 'text', 'Full name'), field('email', 'email', 'Email'), field('about', 'textarea', 'About you')],
		submit_label: 'Apply',
		success_message: 'Thank you for applying.',
		is_active: false,
		submissions: [],
	},
];

/** A demo form's fields and texts without its made-up submissions, for a site package to make */
export function formDefinition(name: string): Pick<TFormRequest, 'name' | 'fields' | 'submit_label' | 'success_message'> | null {
	const demo = DEMO_FORMS.find((form) => form.name === name);

	return demo ? { name: demo.name, fields: demo.fields, submit_label: demo.submit_label, success_message: demo.success_message } : null;
}

/** Adds the demo forms that are missing, matched by name. Forms already there are left alone */
export async function seedDemoForms() {
	const existing = new Set((await formRepository.findAll()).map((form) => form.name));
	let added = 0;

	for (const { submissions, is_active = true, ...demo } of DEMO_FORMS) {
		if (existing.has(demo.name)) continue;

		// No recipient, so seeding never sends email
		const form = await formService.create({ ...demo, locale: 'en', notify_email: '', is_active });
		added++;

		for (const { values, read } of submissions) {
			const { errors, answers } = checkAnswers(demo.fields, values);
			if (Object.keys(errors).length > 0) throw new Error(`Demo submission of "${demo.name}" is not valid: ${JSON.stringify(errors)}`);
			await formRepository.addSubmission({ form_id: form.id, answers, page: null });

			if (!read) continue;
			const { rows } = await formRepository.findSubmissions({ page: 1, limit: 1, formId: form.id, status: 'unread' });
			await formRepository.setRead(rows[0].id, true);
		}
	}

	return added;
}
