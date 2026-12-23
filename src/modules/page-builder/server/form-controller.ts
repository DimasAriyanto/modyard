import { z } from 'zod';
import { Context } from 'hono';
import { NotFoundError } from '@/server/errors';
import { response, getPaginationParams } from '@/server/http/response';
import { formSchema, leadSchema, readStateSchema, submissionSchema, SUBMISSION_DAY, SUBMISSION_STATUSES } from '../form-contracts';
import { formService } from './form-service';

/** What the list and the export narrow the submissions down by; a value that does not fit is left out, as a form id is */
function submissionFilter(c: Context, search?: string) {
	const day = (name: string) => z.string().regex(SUBMISSION_DAY).safeParse(c.req.query(name)).data;

	return {
		formId: z.string().uuid().safeParse(c.req.query('form_id')).data,
		status: z.enum(SUBMISSION_STATUSES).safeParse(c.req.query('status')).data,
		from: day('from'),
		to: day('to'),
		search,
	};
}

const userId = (c: Context) => (c.get('user') as { auid: string }).auid;

function paramId(c: Context) {
	const id = c.req.param('id') as string;
	if (!z.string().uuid().safeParse(id).success) throw new NotFoundError('Form');

	return id;
}

// Parsing drops unknown keys, so a client cannot set other columns
const formBody = async (c: Context) => formSchema.parse(await c.req.json());

export const formsController = {
	async index(c: Context) {
		return response.ok(c, await formService.getAll());
	},

	async show(c: Context) {
		return response.ok(c, await formService.getById(paramId(c)));
	},

	async create(c: Context) {
		return response.created(c, await formService.create({ ...(await formBody(c)), created_by: userId(c) }), 'Form created');
	},

	async update(c: Context) {
		return response.ok(c, await formService.update(paramId(c), { ...(await formBody(c)), updated_by: userId(c) }), 'Form updated');
	},

	async delete(c: Context) {
		await formService.delete(paramId(c));

		return response.success(c, 'Form deleted');
	},

	/** POST /forms/public/:id */
	async submit(c: Context) {
		await formService.submit(paramId(c), submissionSchema.parse(await c.req.json()));

		return response.success(c, 'Sent');
	},

	async submissions(c: Context) {
		const { page, limit, search } = getPaginationParams(c);
		const { rows, total } = await formService.getSubmissions({ page, limit, ...submissionFilter(c, search) });

		return response.paginated(c, rows, { page, limit, total, totalPages: Math.ceil(total / limit) }, 'OK');
	},

	/** The submissions of one form as a CSV file, narrowed by the same filters as the list */
	async exportSubmissions(c: Context) {
		const id = paramId(c);
		const { name, csv } = await formService.exportSubmissions(id, submissionFilter(c, c.req.query('search') || undefined));
		const day = new Date().toISOString().slice(0, 10);
		const file = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'form'}-submissions-${day}.csv`;

		return c.body(csv, 200, {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="${file}"`,
			// Answers are personal data: no copy is kept by a cache
			'Cache-Control': 'no-store',
			'X-Content-Type-Options': 'nosniff',
		});
	},

	/** Whether a submission can be saved as a contact at all, so the screen shows the button only when it can */
	async leadTarget(c: Context) {
		return response.ok(c, { available: formService.canSaveAsContact() });
	},

	async saveAsContact(c: Context) {
		const user = c.get('user') as { auid: string; aurl: string | null };
		const lead = leadSchema.parse(await c.req.json());

		return response.ok(c, await formService.saveAsContact(paramId(c), lead, { id: user.auid, isAdmin: user.aurl === 'admin' }));
	},

	async setRead(c: Context) {
		await formService.setRead(paramId(c), readStateSchema.parse(await c.req.json()).read);

		return response.success(c, 'Submission updated');
	},

	async deleteSubmission(c: Context) {
		await formService.deleteSubmission(paramId(c));

		return response.success(c, 'Submission deleted');
	},
};
