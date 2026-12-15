import { z } from 'zod';
import { businessHourSchema, type TBusinessHour } from '@/contracts';
import { MAX_AMOUNT } from '../invoice/contracts';
import type { TInvoiceStatus } from '../invoice/contracts';

// ============================================
// REQUEST SCHEMAS
// ============================================

export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;

export type TAppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_STATUS_LABELS: Record<TAppointmentStatus, string> = {
	pending: 'Pending',
	confirmed: 'Confirmed',
	completed: 'Completed',
	cancelled: 'Cancelled',
	no_show: 'No show',
};

export const APPOINTMENT_ACTIONS = ['confirm', 'complete', 'no_show', 'cancel', 'reopen'] as const;

export type TAppointmentAction = (typeof APPOINTMENT_ACTIONS)[number];

/** Which statuses each action starts from, and where it leads */
export const APPOINTMENT_TRANSITIONS: Record<TAppointmentAction, { from: TAppointmentStatus[]; to: TAppointmentStatus }> = {
	confirm: { from: ['pending'], to: 'confirmed' },
	complete: { from: ['confirmed'], to: 'completed' },
	no_show: { from: ['confirmed'], to: 'no_show' },
	cancel: { from: ['pending', 'confirmed'], to: 'cancelled' },
	reopen: { from: ['completed', 'no_show'], to: 'confirmed' },
};

/** Only these can still be rescheduled or edited */
export const EDITABLE_STATUSES: TAppointmentStatus[] = ['pending', 'confirmed'];

const dateString = z.iso.date('Invalid date');

const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time');

export const appointmentRequestSchema = z.object({
	customer_id: z.string().uuid('Select a customer'),
	resource_id: z.string().uuid('Select a resource'),
	product_id: z.string().uuid('Invalid service ID').nullable().optional(),
	service_name: z.string().trim().min(1, 'Service is required').max(255),
	price: z.number().min(0, 'Price cannot be negative').max(MAX_AMOUNT, 'Price is too large'),
	date: dateString,
	start_time: timeString,
	duration_minutes: z.number().int('Duration must be whole minutes').min(5, 'Duration must be at least 5 minutes').max(1440, 'Duration is too long'),
	notes: z.string().trim().max(2000).nullable().optional(),
});

export type TAppointmentRequest = z.infer<typeof appointmentRequestSchema>;

export const appointmentActionSchema = z.object({ action: z.enum(APPOINTMENT_ACTIONS) });

const openingHourSchema = businessHourSchema.refine(
	(row) =>
		row.is_closed ||
		(timeString.safeParse(row.open_time).success && timeString.safeParse(row.close_time).success && row.open_time! < row.close_time!),
	{ message: 'Each open day needs an opening time earlier than its closing time' },
);

export const resourceRequestSchema = z.object({
	name: z.string().trim().min(1, 'Name is required').max(100),
	description: z.string().trim().max(500).nullable().optional(),
	hours: z
		.array(openingHourSchema)
		.max(7)
		.refine((rows) => new Set(rows.map((row) => row.day)).size === rows.length, 'Each day can only be listed once'),
	is_active: z.boolean(),
	// Empty means every company can book it
	company_id: z.string().uuid('Invalid company ID').nullable().optional(),
});

export type TResourceRequest = z.infer<typeof resourceRequestSchema>;

// ============================================
// RESPONSE TYPES
// ============================================

export type TResource = {
	id: string;
	name: string;
	description: string | null;
	hours: TBusinessHour[];
	is_active: boolean;
	company_id: string | null;
};

export type TAppointment = {
	id: string;
	company_id: string;
	status: TAppointmentStatus;
	resource_id: string;
	resource_name: string;
	customer_id: string;
	customer_name: string;
	customer_phone: string | null;
	product_id: string | null;
	service_name: string;
	price: number;
	currency: string;
	date: string;
	start_time: string;
	end_time: string;
	notes: string | null;
	invoice: { id: string; number: string | null; status: TInvoiceStatus } | null;
};

export type TAppointmentSchedule = {
	date: string;
	/** `opening` is `null` on a day the resource is closed */
	resources: { id: string; name: string; opening: { open: string; close: string } | null }[];
	/** Appointments holding a slot or already done on that day, earliest first */
	appointments: TAppointment[];
};

export type TAppointmentSummary = {
	date: string;
	today: { total: number; pending: number };
	appointments: TAppointment[];
};

export type TAppointmentCustomerOption = { id: string; name: string; company: string | null; email: string | null };

export type TAppointmentServiceOption = { id: string; name: string; sku: string | null; price: number };
