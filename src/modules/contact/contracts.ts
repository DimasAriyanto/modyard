import { z } from 'zod';

export const contactRoleSchema = z.enum(['customer', 'supplier']);

/** What a contact is to us; used to list only the customers or only the suppliers */
export type TContactRole = z.infer<typeof contactRoleSchema>;

// ============================================
// REQUEST SCHEMAS
// ============================================

// Optional text fields accept '' or null so a saved value can be cleared from the form
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

const contactFields = {
	name: z.string().trim().min(1, 'Name is required').max(255),
	email: z.union([z.literal(''), z.string().trim().email('Invalid email format').max(255)]).nullable().optional(),
	phone: optionalText(30),
	company: optionalText(255),
	address: optionalText(1000),
	notes: optionalText(2000),
	is_customer: z.boolean().optional(),
	is_supplier: z.boolean().optional(),
	is_active: z.boolean().optional(),
	// Empty means the contact is shared by every company
	company_id: z.string().uuid('Invalid company ID').nullable().optional(),
};

/**
 * Create contact request schema
 */
export const createContactSchema = z.object(contactFields);

export type TCreateContactRequest = z.infer<typeof createContactSchema>;

/**
 * Update contact request schema
 */
export const updateContactSchema = z.object(contactFields).partial();

export type TUpdateContactRequest = z.infer<typeof updateContactSchema>;

// ============================================
// RESPONSE SCHEMAS
// ============================================

export const contactSchema = z.object({
	id: z.string(),
	name: z.string(),
	email: z.string().nullable(),
	phone: z.string().nullable(),
	company: z.string().nullable(),
	address: z.string().nullable(),
	notes: z.string().nullable(),
	is_customer: z.boolean(),
	is_supplier: z.boolean(),
	is_active: z.boolean(),
	company_id: z.string().nullable(),
	created_at: z.string(),
	updated_at: z.string(),
	created_by: z.string().nullable().optional(),
	updated_by: z.string().nullable().optional(),
});

export type TContact = z.infer<typeof contactSchema>;
