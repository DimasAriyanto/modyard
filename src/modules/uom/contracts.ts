import { z } from 'zod';

const uomFields = {
	name: z.string().trim().min(1, 'Name is required').max(50),
	// '' or null clears a saved value
	description: z.string().trim().max(2000).nullable().optional(),
	// A multiple of this base unit: 1 of this unit = `factor` of the base. Both empty for a base unit
	base_id: z.string().uuid('Invalid unit ID').nullable().optional(),
	factor: z.number().positive('Factor must be more than zero').max(9_999_999_999).nullable().optional(),
	is_active: z.boolean().optional(),
};

export const createUomSchema = z.object(uomFields);
export type TCreateUomRequest = z.infer<typeof createUomSchema>;

export const updateUomSchema = z.object(uomFields).partial();
export type TUpdateUomRequest = z.infer<typeof updateUomSchema>;

export type TUom = {
	id: string;
	name: string;
	description: string | null;
	base_id: string | null;
	base_name: string | null;
	factor: number | null;
	is_active: boolean;
	created_at: string;
	updated_at: string;
};

/** What a product form needs to offer a unit */
export type TUomOption = Pick<TUom, 'id' | 'name'>;
