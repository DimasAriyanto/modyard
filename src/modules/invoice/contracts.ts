import { z } from 'zod';
import { computeTotals, currencyDecimals, MAX_AMOUNT } from './calc';

// Other modules reach the invoice arithmetic through this file
export { computeTotals, currencyDecimals, MAX_AMOUNT };

// ============================================
// REQUEST SCHEMAS
// ============================================

export const INVOICE_STATUSES = ['draft', 'issued', 'paid', 'void'] as const;

export type TInvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** Actions that move an invoice between statuses */
export const INVOICE_ACTIONS = ['issue', 'pay', 'unpay', 'void'] as const;

export type TInvoiceAction = (typeof INVOICE_ACTIONS)[number];

const MAX_QUANTITY = 999_999_999;

// A real calendar date as YYYY-MM-DD ("2026-02-31" is rejected)
const dateString = z.iso.date('Invalid date');

const amount = (label: string) => z.number().min(0, `${label} cannot be negative`).max(MAX_AMOUNT, `${label} is too large`);

export const invoiceItemInputSchema = z.object({
	product_id: z.string().uuid('Invalid product ID').nullable().optional(),
	name: z.string().trim().min(1, 'Item name is required').max(255),
	description: z.string().trim().max(1000).nullable().optional(),
	unit: z.string().trim().max(30).nullable().optional(),
	quantity: z.number().min(0.001, 'Quantity must be greater than 0').max(MAX_QUANTITY, 'Quantity is too large'),
	unit_price: amount('Price'),
});

export type TInvoiceItemInput = z.infer<typeof invoiceItemInputSchema>;

/**
 * Create / update invoice request schema. A draft is always saved whole, items included.
 * Totals are never accepted from the client — the server computes them.
 */
export const invoiceRequestSchema = z
	.object({
		customer_id: z.string().uuid('Select a customer'),
		issue_date: dateString,
		due_date: z.union([z.literal(''), dateString]).nullable().optional(),
		discount: amount('Discount'),
		// A tax from the tax list wins over `tax_rate`, which only serves an invoice that already carries a rate of its own
		tax_id: z.string().uuid('Invalid tax ID').nullable().optional(),
		tax_rate: z.number().min(0, 'Tax cannot be negative').max(100, 'Tax cannot exceed 100%').optional(),
		notes: z.string().trim().max(2000).nullable().optional(),
		items: z.array(invoiceItemInputSchema).min(1, 'Add at least one item').max(100, 'Too many items'),
	})
	.refine((data) => !data.due_date || data.due_date >= data.issue_date, {
		message: 'Due date cannot be before the invoice date',
		path: ['due_date'],
	});

export type TInvoiceRequest = z.infer<typeof invoiceRequestSchema>;

export const invoiceActionSchema = z.object({ action: z.enum(INVOICE_ACTIONS) });

export type TInvoiceActionRequest = z.infer<typeof invoiceActionSchema>;

// ============================================
// RESPONSE SCHEMAS
// ============================================

export const invoiceItemSchema = z.object({
	id: z.string(),
	product_id: z.string().nullable(),
	name: z.string(),
	description: z.string().nullable(),
	unit: z.string().nullable(),
	quantity: z.number(),
	unit_price: z.number(),
	total: z.number(),
	position: z.number(),
});

export type TInvoiceItem = z.infer<typeof invoiceItemSchema>;

export const invoiceSchema = z.object({
	id: z.string(),
	number: z.string().nullable(),
	status: z.enum(INVOICE_STATUSES),
	company_id: z.string(),
	customer_id: z.string(),
	customer_name: z.string(),
	customer_email: z.string().nullable(),
	customer_phone: z.string().nullable(),
	customer_address: z.string().nullable(),
	issue_date: z.string(),
	due_date: z.string().nullable(),
	currency: z.string(),
	subtotal: z.number(),
	discount: z.number(),
	tax_rate: z.number(),
	tax_id: z.string().nullable(),
	tax_amount: z.number(),
	total: z.number(),
	notes: z.string().nullable(),
	paid_at: z.string().nullable(),
	/** Amount received so far; `null` when no module records payments */
	paid_amount: z.number().nullable(),
	/** Set on invoices that are waiting for a payment, when a module records them */
	record_payment: z.object({ url: z.string(), permission: z.string() }).nullable(),
	created_at: z.string(),
	updated_at: z.string(),
});

export type TInvoice = z.infer<typeof invoiceSchema>;

export type TInvoiceDetail = TInvoice & { items: TInvoiceItem[] };

/** Money still owed, counting only invoices in the app's currency */
export type TInvoiceSummary = {
	currency: string;
	outstanding: { count: number; amount: number };
	overdue: { count: number; amount: number };
	/** The longest overdue first */
	overdue_invoices: { id: string; number: string | null; customer_name: string; due_date: string; days_overdue: number; balance: number }[];
	/** Issued invoices left out because they use another currency */
	other_currency_count: number;
};

export type TInvoiceCustomerOption = { id: string; name: string; company: string | null; email: string | null };

export type TInvoiceTaxOption = { id: string; name: string; rate: number; is_default: boolean };

export type TInvoiceProductOption = {
	id: string;
	name: string;
	sku: string | null;
	description: string | null;
	unit: string | null;
	price: number;
};
