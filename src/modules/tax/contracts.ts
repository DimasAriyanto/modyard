import { z } from 'zod';

const taxFields = {
	name: z.string().trim().min(1, 'Name is required').max(255),
	rate: z.number().min(0, 'Rate cannot be negative').max(100, 'Rate cannot exceed 100%'),
	// '' or null clears a saved value
	description: z.string().trim().max(2000).nullable().optional(),
	// Empty means every company can use it
	company_id: z.string().uuid('Invalid company ID').nullable().optional(),
	is_default: z.boolean().optional(),
	is_active: z.boolean().optional(),
};

export const createTaxSchema = z.object(taxFields);
export type TCreateTaxRequest = z.infer<typeof createTaxSchema>;

export const updateTaxSchema = z.object(taxFields).partial();
export type TUpdateTaxRequest = z.infer<typeof updateTaxSchema>;

export type TTax = {
	id: string;
	name: string;
	rate: number;
	description: string | null;
	company_id: string | null;
	is_default: boolean;
	is_active: boolean;
	created_at: string;
	updated_at: string;
};

/** What the invoice form needs to offer a tax */
export type TTaxOption = Pick<TTax, 'id' | 'name' | 'rate' | 'is_default'>;
