import { z } from 'zod';
import { formatProblem, NUMBERED_DOCUMENTS } from './numbering';

/** Legal forms offered in the form. The column is free text, so a project can add its own. */
export const LEGAL_FORMS = ['pt', 'cv', 'ud', 'firma', 'koperasi', 'yayasan', 'perorangan', 'other'] as const;

export const LEGAL_FORM_LABELS: Record<(typeof LEGAL_FORMS)[number], string> = {
	pt: 'PT',
	cv: 'CV',
	ud: 'UD',
	firma: 'Firma',
	koperasi: 'Koperasi',
	yayasan: 'Yayasan',
	perorangan: 'Perorangan',
	other: 'Other',
};

const MAX_FORMAT = 40;

const text = (max: number) => z.string().trim().max(max).nullable().optional();

const companyFields = {
	parent_id: z.string().uuid().nullable().optional(),
	code: z
		.string()
		.trim()
		.toUpperCase()
		.min(1, 'Code is required')
		.max(30)
		.regex(/^[A-Z0-9][A-Z0-9_-]*$/, 'Use letters, numbers, dash or underscore'),
	name: z.string().trim().min(1, 'Name is required').max(255),
	legal_name: text(255),
	legal_form: text(30),
	tax_id: text(30),
	is_taxable: z.boolean().nullable().optional(),
	address: text(1000),
	phone: text(30),
	email: z.union([z.literal(''), z.string().trim().email('Invalid email format').max(255)]).nullable().optional(),
	logo_url: text(1000),
	currency: z.union([z.literal(''), z.string().trim().toUpperCase().length(3, 'Use a 3-letter currency code')]).nullable().optional(),
	timezone: text(60),
	// Empty text falls back to the parent's format, then the default
	number_formats: z
		.record(z.string(), z.string().trim().max(MAX_FORMAT))
		.refine((formats) => Object.keys(formats).every((type) => NUMBERED_DOCUMENTS.some((doc) => doc.type === type)), 'Unknown document')
		.superRefine((formats, ctx) => {
			for (const format of Object.values(formats)) {
				const problem = format ? formatProblem(format) : null;
				if (problem) ctx.addIssue({ code: 'custom', message: `Number format: ${problem}` });
			}
		})
		.nullable()
		.optional(),
	is_active: z.boolean().optional(),
};

export const createCompanySchema = z.object(companyFields);
export type TCreateCompanyRequest = z.infer<typeof createCompanySchema>;

export const updateCompanySchema = z.object(companyFields).partial();
export type TUpdateCompanyRequest = z.infer<typeof updateCompanySchema>;

/** Who may work in a company; the whole list is replaced */
export const setCompanyUsersSchema = z.object({
	users: z.array(z.object({ user_id: z.string().uuid(), is_default: z.boolean().optional(), role_ids: z.array(z.string().uuid()).max(50).optional() })).max(500),
});
export type TSetCompanyUsersRequest = z.infer<typeof setCompanyUsersSchema>;

/** What applies to a company once a branch has taken what it left empty from its parent */
export type TCompanyEffective = { currency: string; timezone: string; tax_id: string | null; is_taxable: boolean };

export type TCompany = {
	id: string;
	parent_id: string | null;
	parent_name: string | null;
	code: string;
	name: string;
	legal_name: string | null;
	legal_form: string | null;
	tax_id: string | null;
	is_taxable: boolean | null;
	address: string | null;
	phone: string | null;
	email: string | null;
	logo_url: string | null;
	currency: string | null;
	timezone: string | null;
	number_formats: Record<string, string> | null;
	is_active: boolean;
	effective: TCompanyEffective;
	created_at: string;
	updated_at: string;
};

/** The companies the signed-in user works in right now; the first is the one new records go to */
export const setActiveCompaniesSchema = z.object({ company_ids: z.array(z.string().uuid()).min(1).max(50) });
export type TSetActiveCompaniesRequest = z.infer<typeof setActiveCompaniesSchema>;

/** A company the user may work in */
export type TCompanyAccess = { company: TCompany; is_default: boolean; active: boolean };

/** A user who works in a company, with the roles they have there (on top of the roles they have everywhere) */
export type TCompanyUser = { user_id: string; name: string | null; email: string; is_default: boolean; role_ids: string[] };
