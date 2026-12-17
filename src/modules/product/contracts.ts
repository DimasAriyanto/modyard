import { z } from 'zod';

// ============================================
// REQUEST SCHEMAS
// ============================================

/**
 * Create / rename product category request schema
 */
export const productCategoryRequestSchema = z.object({
	name: z.string().trim().min(1, 'Name is required').max(100),
});

export type TProductCategoryRequest = z.infer<typeof productCategoryRequestSchema>;

// ============================================
// RESPONSE SCHEMAS
// ============================================

export const productCategorySchema = z.object({
	id: z.string(),
	name: z.string(),
	created_at: z.string(),
	updated_at: z.string(),
	created_by: z.string().nullable().optional(),
	updated_by: z.string().nullable().optional(),
});

export type TProductCategory = z.infer<typeof productCategorySchema>;

// ============================================
// REQUEST SCHEMAS
// ============================================

export const PRODUCT_TYPES = ['product', 'service'] as const;

export const productTypeSchema = z.enum(PRODUCT_TYPES);

export type TProductType = z.infer<typeof productTypeSchema>;

// Largest value a numeric(15,2) column can hold
const MAX_PRICE = 9_999_999_999_999.99;

const productFields = {
	type: productTypeSchema,
	sku: z.string().trim().max(50).nullable().optional(),
	name: z.string().trim().min(1, 'Name is required').max(255),
	description: z.string().trim().max(2000).nullable().optional(),
	// An uploaded file or a web address; nothing else can end up in an `img` on the public site
	image_url: z.string().trim().max(500).regex(/^($|https?:\/\/|\/(?!\/))/i, 'Use an address starting with http(s):// or /').nullable().optional(),
	price: z.number().min(0, 'Price cannot be negative').max(MAX_PRICE, 'Price is too large'),
	unit: z.string().trim().max(30).nullable().optional(),
	// A unit from the units table; its name is copied into `unit`
	unit_id: z.string().uuid('Invalid unit ID').nullable().optional(),
	category_id: z.string().uuid('Invalid category ID').nullable().optional(),
	is_active: z.boolean().optional(),
	show_on_website: z.boolean().optional(),
	// Empty means the product is shared by every company
	company_id: z.string().uuid('Invalid company ID').nullable().optional(),
};

/**
 * Create product request schema
 */
export const createProductSchema = z.object(productFields);

export type TCreateProductRequest = z.infer<typeof createProductSchema>;

/**
 * Update product request schema
 */
export const updateProductSchema = z.object(productFields).partial();

export type TUpdateProductRequest = z.infer<typeof updateProductSchema>;

// ============================================
// RESPONSE SCHEMAS
// ============================================

export const productSchema = z.object({
	id: z.string(),
	type: productTypeSchema,
	sku: z.string().nullable(),
	name: z.string(),
	description: z.string().nullable(),
	image_url: z.string().nullable(),
	price: z.number(),
	unit: z.string().nullable(),
	unit_id: z.string().nullable(),
	category_id: z.string().nullable(),
	category: productCategorySchema.nullable().optional(),
	is_active: z.boolean(),
	show_on_website: z.boolean(),
	company_id: z.string().nullable(),
	created_at: z.string(),
	updated_at: z.string(),
	created_by: z.string().nullable().optional(),
	updated_by: z.string().nullable().optional(),
});

export type TProduct = z.infer<typeof productSchema>;

export const productUnitOptionSchema = z.object({ id: z.string(), name: z.string() });

export type TProductUnitOption = z.infer<typeof productUnitOptionSchema>;
