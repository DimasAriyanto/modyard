import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { call, createUser, fails, ok } from './helpers';

const field = (id: string, label: string, type = 'text') => ({ id, type, label, required: false, options: [] });
let visitor = 0;

async function submission(answers: object) {
	const form = await ok('POST', '/forms', {
		name: 'Quote request',
		locale: 'en',
		fields: [field('name', 'Your name'), field('email', 'Email', 'email'), field('phone', 'Phone', 'phone')],
		submit_label: 'Send',
		success_message: 'Thanks',
		notify_email: '',
		is_active: true,
	});
	await call('POST', `/forms/public/${form.id}`, { answers }, undefined, { 'x-forwarded-for': `10.7.0.${++visitor}` });
	const [sent] = await ok('GET', `/forms/submissions?form_id=${form.id}`);

	return sent.id as string;
}

const contactsWith = async (search: string) => (await ok('GET', `/contacts?search=${encodeURIComponent(search)}`)) as { id: string; name: string; email: string | null; phone: string | null; notes: string | null; is_customer: boolean }[];

test('a submission is saved as a contact, once for each email, and only by someone who may add contacts', async () => {
	const { db } = await import('@/server/databases/client');
	const { AuditLogsTable } = await import('@/server/databases/schemas');

	assert.deepEqual(await ok('GET', '/forms/lead-target'), { available: true });

	const first = await submission({ name: 'Ann Lee', email: 'ann.lead@example.com', phone: '+62 812 555' });
	const saved = await ok('POST', `/forms/submissions/${first}/contact`, { name: 'Ann Lee', email: 'Ann.Lead@Example.com', phone: '+62 812 555' });
	assert.equal(saved.existing, false);

	const [contact] = await contactsWith('ann.lead@example.com');
	assert.equal(contact.id, saved.contact_id);
	assert.deepEqual([contact.name, contact.email, contact.phone, contact.is_customer], ['Ann Lee', 'ann.lead@example.com', '+62 812 555', true]);
	assert.match(contact.notes ?? '', /Quote request/);

	// The same email again finds the contact and leaves it as it is
	const second = await submission({ name: 'Annie', email: 'ann.lead@example.com' });
	const again = await ok('POST', `/forms/submissions/${second}/contact`, { name: 'Annie', email: 'ann.lead@example.com', phone: '' });
	assert.deepEqual({ id: again.contact_id, existing: again.existing }, { id: saved.contact_id, existing: true });
	const kept = await contactsWith('ann.lead@example.com');
	assert.equal(kept.length, 1);
	assert.equal(kept[0].name, 'Ann Lee');

	// A person with no email is a new contact each time, since nothing says it is the same one
	const third = await submission({ name: 'No Email' });
	const noEmail = await ok('POST', `/forms/submissions/${third}/contact`, { name: 'No Email' });
	assert.equal(noEmail.existing, false);

	// Both what was created and the submission it came from are in the audit log
	const entry = (entity: string, id: string, action: string) => db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, entity), eq(AuditLogsTable.entity_id, id), eq(AuditLogsTable.action, action)));
	assert.equal((await entry('contact', saved.contact_id, 'create')).length, 1);
	assert.equal((await entry('form_submission', first, 'save-as-contact')).length, 1);

	// A name is needed, the submission has to exist, and managing forms is not enough to add contacts
	await fails('POST', `/forms/submissions/${first}/contact`, { name: ' ', email: '' }, 400, /Name is required/);
	await fails('POST', `/forms/submissions/${first}/contact`, { name: 'X', email: 'not an email' }, 400, /Invalid email/);
	await fails('POST', `/forms/submissions/00000000-0000-4000-8000-000000000000/contact`, { name: 'X' }, 404, /Submission/);
	const formStaff = await createUser('lead-form-staff', ['menu.form.view', 'menu.form.manage']);
	assert.equal((await call('POST', `/forms/submissions/${first}/contact`, { name: 'Z', email: 'z.lead@example.com' }, formStaff)).status, 403);
	assert.equal((await contactsWith('z.lead@example.com')).length, 0);
	const both = await createUser('lead-both', ['menu.form.view', 'menu.form.manage', 'menu.contact.manage']);
	assert.equal((await call('POST', `/forms/submissions/${first}/contact`, { name: 'Z', email: 'z.lead@example.com' }, both)).status, 200);
	// Viewing submissions alone does not allow saving one
	const viewer = await createUser('lead-viewer', ['menu.form.view', 'menu.contact.manage']);
	assert.equal((await call('POST', `/forms/submissions/${first}/contact`, { name: 'Y' }, viewer)).status, 403);
});
