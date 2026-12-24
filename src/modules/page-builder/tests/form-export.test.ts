import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { call, callText, createUser, ok } from '../../../../tests/helpers';
import { leadFromAnswers } from '../form-contracts';
import { csvCell, submissionsCsv } from '../submission-csv';

const field = (id: string, label: string, extra: object = {}) => ({ id, type: 'text', label, required: false, options: [], ...extra });
let visitor = 0;
const send = (id: string, answers: object) => call('POST', `/forms/public/${id}`, { answers }, undefined, { 'x-forwarded-for': `10.8.0.${++visitor}` });
const BOM = '\uFEFF';

test('a cell is quoted when it needs to be and cannot run as a formula', () => {
	assert.equal(csvCell('plain'), 'plain');
	assert.equal(csvCell('a, b'), '"a, b"');
	assert.equal(csvCell('say "hi"'), '"say ""hi"""');
	assert.equal(csvCell('two\nlines'), '"two\nlines"');
	// What would run as a formula gets a leading quote
	for (const value of ['=1+1', '+cmd|calc', '-2+3x', '@SUM(A1)', '\tx', '=HYPERLINK("http://x")']) assert.ok(csvCell(value).replace(/^"/, '').startsWith("'"), value);
	// A phone number or a figure is left as typed
	for (const value of ['+62 812-3456-7890', '-12.5', '(021) 555 0100', '+1 (555) 010 200']) assert.equal(csvCell(value), value);
	assert.equal(csvCell('+1 (555) 010,200'), '"+1 (555) 010,200"');
});

test('the file has a column for each field, then one for each answer whose field is gone', () => {
	const csv = submissionsCsv(
		[field('name', 'Name'), field('note', 'Note')],
		[
			{ created_at: '2026-03-01T08:00:00.000', page: '/contact', read_at: null, answers: [{ id: 'name', label: 'Name', type: 'text', value: 'Ann' }, { id: 'old', label: 'Old question', type: 'text', value: 'kept' }] },
			{ created_at: '2026-03-02 09:30:00', page: null, read_at: '2026-03-03 10:00:00', answers: [{ id: 'note', label: 'Note', type: 'text', value: 'a, "b"' }] },
		],
	);

	assert.equal(csv, `${BOM}Sent,Page,Status,Name,Note,Old question\r\n2026-03-01 08:00:00,/contact,Unread,Ann,,kept\r\n2026-03-02 09:30:00,,Read,,"a, ""b""",\r\n`);
});

test('an export follows the filters, needs its own permission and leaves a line in the audit log', async () => {
	const { db } = await import('@/server/databases/client');
	const { AuditLogsTable } = await import('@/server/databases/schemas');
	const form = await ok('POST', '/forms', {
		name: 'Quote request!',
		locale: 'en',
		fields: [field('name', 'Name', { required: true }), field('wish', 'Wish')],
		submit_label: 'Send',
		success_message: 'Thanks',
		notify_email: '',
		is_active: true,
	});
	await send(form.id, { name: 'Ann', wish: '=1+1' });
	await send(form.id, { name: 'Bob', wish: 'plain, with comma' });
	const [first] = (await ok('GET', `/forms/submissions?form_id=${form.id}&search=Ann`)) as { id: string }[];
	await ok('PUT', `/forms/submissions/${first.id}`, { read: true });

	const all = await callText(`/forms/${form.id}/export`);
	assert.equal(all.status, 200);
	assert.match(all.headers.get('content-type') ?? '', /^text\/csv/);
	assert.match(all.headers.get('content-disposition') ?? '', /^attachment; filename="quote-request-submissions-\d{4}-\d{2}-\d{2}\.csv"$/);
	assert.equal(all.headers.get('cache-control'), 'no-store');
	assert.ok(all.text.startsWith(`${BOM}Sent,Page,Status,Name,Wish\r\n`));
	assert.match(all.text, /,Read,Ann,'=1\+1\r\n/);
	assert.match(all.text, /,Unread,Bob,"plain, with comma"\r\n/);

	const unread = await callText(`/forms/${form.id}/export?status=unread`);
	assert.ok(unread.text.includes('Bob') && !unread.text.includes('Ann'));
	assert.ok(!(await callText(`/forms/${form.id}/export?search=nobody`)).text.includes('Bob'));
	assert.equal((await callText(`/forms/not-an-id/export`)).status, 404);

	// Seeing and managing the submissions is not enough to take them out
	const staff = await createUser('form-staff', ['menu.form.view', 'menu.form.manage']);
	assert.equal((await callText(`/forms/${form.id}/export`, staff)).status, 403);
	const exporter = await createUser('form-exporter', ['menu.form.export']);
	assert.equal((await callText(`/forms/${form.id}/export`, exporter)).status, 200);

	const [entry] = await db.select().from(AuditLogsTable).where(and(eq(AuditLogsTable.entity, 'form'), eq(AuditLogsTable.entity_id, form.id), eq(AuditLogsTable.action, 'export')));
	assert.ok(entry, 'the export is logged');
	assert.equal(JSON.stringify(entry.changes).includes('plain, with comma'), false, 'the answers are not logged');
});

test('the name, email and phone of a submission are found in its answers', () => {
	const answer = (id: string, label: string, type: string, value: string) => ({ id, label, type: type as 'text', value });

	assert.deepEqual(
		leadFromAnswers([answer('topic', 'Topic', 'text', 'Sales'), answer('who', 'Your name', 'text', ' Ann Lee '), answer('mail', 'Email', 'email', 'ann@example.com'), answer('tel', 'Phone', 'phone', '+62 812')]),
		{ name: 'Ann Lee', email: 'ann@example.com', phone: '+62 812' },
	);
	// Without a field that is called a name, the first text answer stands in, and what is missing stays empty
	assert.deepEqual(leadFromAnswers([answer('a', 'Company', 'text', 'Acme'), answer('b', 'Message', 'text', 'Hi')]), { name: 'Acme', email: '', phone: '' });
	assert.deepEqual(leadFromAnswers([answer('a', 'Nama lengkap', 'text', ''), answer('b', 'Nama', 'text', 'Budi')]), { name: 'Budi', email: '', phone: '' });
	assert.deepEqual(leadFromAnswers([]), { name: '', email: '', phone: '' });
});
