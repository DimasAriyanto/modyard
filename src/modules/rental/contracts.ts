import { z } from 'zod';
import { MAX_AMOUNT } from '../invoice/contracts';
import type { TInvoiceStatus } from '../invoice/contracts';
import { daysBetween } from './availability';

// ============================================
// REQUEST SCHEMAS
// ============================================

export const RENTAL_STATUSES = ['pending', 'confirmed', 'active', 'returned', 'cancelled'] as const;

export type TRentalStatus = (typeof RENTAL_STATUSES)[number];

export const RENTAL_STATUS_LABELS: Record<TRentalStatus, string> = {
	pending: 'Pending',
	confirmed: 'Confirmed',
	active: 'Out',
	returned: 'Returned',
	cancelled: 'Cancelled',
};

export const RENTAL_ACTIONS = ['confirm', 'pickup', 'return', 'cancel', 'reopen'] as const;

export type TRentalAction = (typeof RENTAL_ACTIONS)[number];

/** Which statuses each action starts from, and where it leads */
export const RENTAL_TRANSITIONS: Record<TRentalAction, { from: TRentalStatus[]; to: TRentalStatus }> = {
	confirm: { from: ['pending'], to: 'confirmed' },
	pickup: { from: ['confirmed'], to: 'active' },
	return: { from: ['active'], to: 'returned' },
	cancel: { from: ['pending', 'confirmed'], to: 'cancelled' },
	reopen: { from: ['returned'], to: 'active' },
};

/** A rental that is already out can still be extended or have its rate and notes corrected */
export const EDITABLE_STATUSES: TRentalStatus[] = ['pending', 'confirmed', 'active'];

export const MAX_DAYS = 365;
export const MAX_STOCK = 9999;

const dateString = z.iso.date('Invalid date');

const rate = z.number().min(0, 'Rate cannot be negative').max(MAX_AMOUNT, 'Rate is too large');

const count = (label: string) => z.number().int(`${label} must be a whole number`).min(1, `${label} must be at least 1`).max(MAX_STOCK, `${label} is too large`);

export const rentalRequestSchema = z
	.object({
		customer_id: z.string().uuid('Select a customer'),
		unit_id: z.string().uuid('Select a unit'),
		quantity: count('Quantity'),
		start_date: dateString,
		end_date: dateString,
		daily_rate: rate,
		notes: z.string().trim().max(2000).nullable().optional(),
	})
	.refine((data) => data.end_date > data.start_date, { message: 'Return date must be after the start date', path: ['end_date'] })
	.refine((data) => daysBetween(data.start_date, data.end_date) <= MAX_DAYS, {
		message: `A rental cannot be longer than ${MAX_DAYS} days`,
		path: ['end_date'],
	});

export type TRentalRequest = z.infer<typeof rentalRequestSchema>;

export const rentalActionSchema = z.object({ action: z.enum(RENTAL_ACTIONS) });

export const unitRequestSchema = z.object({
	/** The product rented out. Without it, `name` is used to find or create one */
	product_id: z.string().uuid('Select a product').nullable().optional(),
	name: z.string().trim().max(150).optional(),
	description: z.string().trim().max(500).nullable().optional(),
	daily_rate: rate,
	quantity: count('Stock'),
	is_active: z.boolean(),
	// Empty means every company can rent it out
	company_id: z.string().uuid('Invalid company ID').nullable().optional(),
}).refine((data) => data.product_id || data.name, { message: 'Name is required', path: ['name'] });

export type TUnitRequest = z.infer<typeof unitRequestSchema>;

// ============================================
// RESPONSE TYPES
// ============================================

export type TUnit = {
	id: string;
	product_id: string | null;
	name: string;
	description: string | null;
	daily_rate: number;
	quantity: number;
	is_active: boolean;
	company_id: string | null;
};

export type TRental = {
	id: string;
	company_id: string;
	status: TRentalStatus;
	unit_id: string;
	unit_name: string;
	customer_id: string;
	customer_name: string;
	customer_phone: string | null;
	quantity: number;
	start_date: string;
	end_date: string;
	returned_on: string | null;
	days: number;
	daily_rate: number;
	total: number;
	/** Days past the return date: so far while out, final once returned */
	late_days: number;
	currency: string;
	notes: string | null;
	invoice: { id: string; number: string | null; status: TInvoiceStatus } | null;
};

export type TAvailability = {
	from: string;
	dates: string[];
	units: { id: string; name: string; quantity: number; free: number[] }[];
};

export type TRentalSummary = {
	date: string;
	/** Items currently with customers */
	out: { quantity: number; rentals: number };
	pickups_today: number;
	overdue: number;
	/** Out and due today or earlier, the longest overdue first */
	returns_due: TRental[];
};

export type TRentalProductOption = { id: string; name: string; company_id: string | null };

export type TRentalCustomerOption = { id: string; name: string; company: string | null; email: string | null };
