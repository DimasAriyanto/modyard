import assert from 'node:assert/strict';
import { test } from 'node:test';
import { call, createUser, fails, ok } from '../../../../tests/helpers';

const field = (id: string, extra: object = {}) => ({ id, type: 'text', label: id, required: false, options: [], ...extra });
const newForm = (extra: object = {}) =>
	ok('POST', '/forms', {
		name: 'Contact',
		locale: 'en',
		fields: [field('name', { required: true }), field('email', { type: 'email' }), field('topic', { type: 'select', options: ['Sales', 'Support'] })],
		submit_label: 'Send',
		success_message: 'Thanks',
		notify_email: '',
		is_active: true,
		...extra,
	});
// Each visitor has an address of their own, so the rate limit does not reach across tests
let visitor = 0;
const send = (id: string, answers: object, extra: object = {}, ip = `10.9.0.${++visitor}`) =>
	call('POST', `/forms/public/${id}`, { answers, ...extra }, undefined, { 'x-forwarded-for': ip });
const sent = async (formId: string) => ok('GET', `/forms/submissions?form_id=${formId}`);

test('a visitor sends a form, which is checked and kept as answered', async () => {
	const form = await newForm();

	const invalid = await send(form.id, { email: 'nope', topic: 'Other' });
	assert.equal(invalid.status, 400);
	assert.match(invalid.text, /"name":\["required"\].*"email":\["email"\].*"topic":\["option"\]/);

	const response = await send(form.id, { name: ' Ann ', topic: 'Sales', injected: 'x' }, { page: '/contact-us' });
	assert.equal(response.status, 200, response.text);

	await ok('PUT', `/forms/${form.id}`, { ...form, fields: [field('name', { label: 'Renamed' })] });
	const [submission] = await sent(form.id);
	assert.deepEqual(submission.answers.map((answer: { label: string; value: string }) => [answer.label, answer.value]), [['name', 'Ann'], ['email', ''], ['topic', 'Sales']]);
	assert.equal(submission.page, '/contact-us');
});

test('bots, switched off forms and floods keep nothing', async () => {
	const form = await newForm();
	assert.equal((await send(form.id, { name: 'Bot' }, { website: 'spam.example' })).status, 200);
	assert.equal((await sent(form.id)).length, 0);

	for (let index = 0; index < 10; index++) await send(form.id, { name: 'Flood' }, {}, '10.8.0.1');
	assert.equal((await send(form.id, { name: 'Flood' }, {}, '10.8.0.1')).status, 429);

	await ok('PUT', `/forms/${form.id}`, { ...form, is_active: false });
	assert.equal((await send(form.id, { name: 'Late' })).status, 404);
});

test('submissions are marked read, block deleting their form, and need permission', async () => {
	const form = await newForm();
	await send(form.id, { name: 'Ann' });
	const [submission] = await sent(form.id);

	// The list of forms says how many submissions each one holds and how many of them nobody has opened
	const counts = async () => (await ok('GET', '/forms')).find((item: { id: string }) => item.id === form.id) as { submissions: number; unread: number };
	assert.deepEqual({ submissions: (await counts()).submissions, unread: (await counts()).unread }, { submissions: 1, unread: 1 });
	await ok('PUT', `/forms/submissions/${submission.id}`, { read: true });
	assert.deepEqual({ submissions: (await counts()).submissions, unread: (await counts()).unread }, { submissions: 1, unread: 0 });

	await fails('DELETE', `/forms/${form.id}`, undefined, 400, /has submissions/);
	await ok('DELETE', `/forms/submissions/${submission.id}`);
	await ok('DELETE', `/forms/${form.id}`);

	const viewer = await createUser('form-viewer', ['menu.form.view']);
	assert.equal((await call('GET', '/forms', undefined, viewer)).status, 200);
	assert.equal((await call('POST', '/forms', {}, viewer)).status, 403);
	assert.equal((await call('GET', '/forms/submissions', undefined, undefined, { authorization: '' })).status, 401);
});

test('a page shows the form it names', async () => {
	const form = await newForm({ notify_email: 'owner@example.com' });
	const element = { id: 'form-element', type: 'form', settings: { align: 'left' }, content: { form_id: form.id } };
	const section = {
		id: 'form-section',
		settings: { background: 'none', padding: 'md', width: 'contained' },
		columns: [{ id: 'form-column', width: { desktop: 12, tablet: 12, mobile: 12 }, elements: [element] }],
	};

	const data = await ok('POST', '/pages/blocks', { locale: 'en', document: { sections: [section] } });
	assert.equal(data['form-element'].form.submit_label, 'Send');
	assert.equal(data['form-element'].form.notify_email, undefined);
});

test('the submissions of a form can be narrowed by status, period and the words in the answers', async () => {
	const { db } = await import('@/server/databases/client');
	const { FormSubmissionsTable } = await import('../server/schema');
	const { eq } = await import('drizzle-orm');
	const form = await newForm();
	const other = await newForm({ name: 'Other form' });
	await send(form.id, { name: 'Ann Lee', email: 'ann@example.com', topic: 'Sales' });
	await send(form.id, { name: 'Bob 100%', email: 'bob@example.com', topic: 'Support' });
	await send(form.id, { name: 'Cara', email: 'cara@example.com', topic: 'Sales' });
	await send(other.id, { name: 'Ann Other' });

	// Dates are set by hand so that the period has edges to test
	const [ann, bob, cara] = ((await sent(form.id)) as { id: string; answers: { value: string }[] }[]).sort((a, b) => a.answers[0].value.localeCompare(b.answers[0].value));
	const setDate = (id: string, created_at: string) => db.update(FormSubmissionsTable).set({ created_at }).where(eq(FormSubmissionsTable.id, id));
	await setDate(ann.id, '2026-03-01 08:00:00');
	await setDate(bob.id, '2026-03-10 23:59:59');
	await setDate(cara.id, '2026-03-11 00:00:00');
	await ok('PUT', `/forms/submissions/${bob.id}`, { read: true });

	const names = async (query: string) => ((await ok('GET', `/forms/submissions?form_id=${form.id}&${query}`)) as { answers: { value: string }[] }[]).map((item) => item.answers[0].value).sort();

	assert.deepEqual(await names(''), ['Ann Lee', 'Bob 100%', 'Cara']);
	assert.deepEqual(await names('status=read'), ['Bob 100%']);
	assert.deepEqual(await names('status=unread'), ['Ann Lee', 'Cara']);
	// The last day of a period counts to its end, and the first day from its start
	assert.deepEqual(await names('from=2026-03-01&to=2026-03-10'), ['Ann Lee', 'Bob 100%']);
	assert.deepEqual(await names('from=2026-03-11'), ['Cara']);
	assert.deepEqual(await names('to=2026-02-28'), []);
	// The words are looked for in the answers, in any case, and in any answer
	assert.deepEqual(await names('search=ANN'), ['Ann Lee']);
	assert.deepEqual(await names('search=example.com'), ['Ann Lee', 'Bob 100%', 'Cara']);
	assert.deepEqual(await names('search=support'), ['Bob 100%']);
	// `%` and `_` typed are only themselves, and the labels of the form are not searched
	assert.deepEqual(await names('search=100%25'), ['Bob 100%']);
	assert.deepEqual(await names('search=%25'), ['Bob 100%']);
	assert.deepEqual(await names('search=_'), []);
	assert.deepEqual(await names('search=topic'), []);
	// Filters together, and values that do not fit are ignored rather than answered with an error
	assert.deepEqual(await names('status=unread&search=sales&from=2026-03-11'), ['Cara']);
	assert.deepEqual(await names('status=bogus&from=yesterday&to=2026-13-45x'), ['Ann Lee', 'Bob 100%', 'Cara']);
});
