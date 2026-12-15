import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { settingService } from '@/server/services';
import { todayIn } from '@/libs/dayjs';
import { blankToNull } from '@/libs/string';
import { companyForNewRecord, findCompany, isUsableBy } from '../../company/server/public';
import { findCustomer } from '../../contact/server/public';
import { createInvoice, deleteInvoice, getCustomerOptions, getProductOptions } from '../../invoice/server/public';
import { findProduct } from '../../product/server/public';
import {
	APPOINTMENT_TRANSITIONS,
	EDITABLE_STATUSES,
	type TAppointmentAction,
	type TAppointmentRequest,
	type TResourceRequest,
} from '../contracts';
import { addMinutes, openingOn, toMinutes } from '../time';
import { appointmentRepository, type TAppointmentFilter } from './repository';

const NOT_EDITABLE = 'Only pending or confirmed appointments can be changed';

const ACTION_ERRORS: Record<TAppointmentAction, string> = {
	confirm: 'Only pending appointments can be confirmed',
	complete: 'Only confirmed appointments can be completed',
	no_show: 'Only confirmed appointments can be marked as no show',
	cancel: 'Only pending or confirmed appointments can be cancelled',
	reopen: 'Only completed or no-show appointments can be reopened',
};

type TRow = NonNullable<Awaited<ReturnType<typeof appointmentRepository.findById>>>;

function present({ invoice_number, invoice_status, ...appointment }: TRow) {
	return {
		...appointment,
		invoice:
			appointment.invoice_id && invoice_status ? { id: appointment.invoice_id, number: invoice_number, status: invoice_status } : null,
	};
}

const slotTaken = (taken: { start_time: string; end_time: string }) =>
	new ConflictError(`This resource is already booked from ${taken.start_time} to ${taken.end_time}`);

const invalid = (field: string, message: string) => new ValidationError(message, { [field]: [message] });

export class AppointmentService {
	async getAllAppointments(options: TAppointmentFilter & { page: number; limit: number }) {
		const { page, limit } = options;
		const [rows, total] = await Promise.all([appointmentRepository.findAll(options), appointmentRepository.count(options)]);

		return { data: rows.map(present), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getAppointmentById(id: string) {
		const appointment = await appointmentRepository.findById(id);

		if (!appointment) {
			throw new NotFoundError('Appointment');
		}

		return present(appointment);
	}

	async getSchedule(requested?: string) {
		const date = requested ?? (await this.today());
		const [resources, rows] = await Promise.all([appointmentRepository.findResources(), appointmentRepository.findByDate(date)]);
		const booked = new Set(rows.map((row) => row.resource_id));

		return {
			date,
			// An inactive resource still shows on days it has bookings
			resources: resources
				.filter((resource) => resource.is_active || booked.has(resource.id))
				.map((resource) => ({ id: resource.id, name: resource.name, opening: openingOn(resource.hours, date) })),
			appointments: rows.map(present),
		};
	}

	async getSummary() {
		const date = await this.today();
		const rows = await appointmentRepository.findByDate(date);

		return {
			date,
			today: { total: rows.length, pending: rows.filter((row) => row.status === 'pending').length },
			appointments: rows.filter((row) => row.status !== 'completed').map(present),
		};
	}

	async createAppointment(data: TAppointmentRequest & { created_by?: string }) {
		const settings = await settingService.getSettings();
		const values = await this.buildValues(data);

		const outcome = await appointmentRepository.withFreeSlot(values, null, (tx) =>
			appointmentRepository.insert(tx, { ...values, currency: settings.currency, created_by: data.created_by }),
		);
		if ('taken' in outcome) throw slotTaken(outcome.taken!);

		return this.getAppointmentById(outcome.result.id);
	}

	async updateAppointment(id: string, data: TAppointmentRequest & { updated_by?: string }) {
		const existing = await this.getAppointmentById(id);
		if (!EDITABLE_STATUSES.includes(existing.status)) {
			throw new ConflictError(NOT_EDITABLE);
		}

		const values = await this.buildValues(data, existing);

		const outcome = await appointmentRepository.withFreeSlot(values, id, (tx) =>
			appointmentRepository.updateIfStatus(id, EDITABLE_STATUSES, { ...values, updated_by: data.updated_by }, tx),
		);
		if ('taken' in outcome) throw slotTaken(outcome.taken!);
		if (!outcome.result) throw new ConflictError(NOT_EDITABLE);

		return this.getAppointmentById(id);
	}

	async applyAction(id: string, action: TAppointmentAction, userId?: string) {
		const existing = await this.getAppointmentById(id);
		const { from, to } = APPOINTMENT_TRANSITIONS[action];
		const failed = new ConflictError(ACTION_ERRORS[action]);

		if (!from.includes(existing.status)) throw failed;
		if ((action === 'complete' || action === 'no_show') && existing.date > (await this.today())) {
			throw new ConflictError('This appointment has not taken place yet');
		}

		const change = { status: to, updated_by: userId };

		// A no-show gave up its slot, which may have been booked by someone else since
		if (existing.status === 'no_show') {
			const outcome = await appointmentRepository.withFreeSlot(existing, id, (tx) =>
				appointmentRepository.updateIfStatus(id, [existing.status], change, tx),
			);
			if ('taken' in outcome) throw slotTaken(outcome.taken!);
			if (!outcome.result) throw failed;
		} else if (!(await appointmentRepository.updateIfStatus(id, [existing.status], change))) {
			throw failed;
		}

		return this.getAppointmentById(id);
	}

	/** Creates a draft invoice for the appointment's service */
	async createInvoice(id: string, userId?: string) {
		const [appointment, settings] = await Promise.all([this.getAppointmentById(id), settingService.getSettings()]);

		if (appointment.status === 'cancelled') {
			throw new ConflictError('A cancelled appointment cannot be invoiced');
		}
		if (appointment.invoice && appointment.invoice.status !== 'void') {
			throw new ConflictError('This appointment already has an invoice');
		}
		if (appointment.currency !== settings.currency) {
			throw new ConflictError(`This appointment is priced in ${appointment.currency}, but invoices now use ${settings.currency}`);
		}

		const invoice = await createInvoice({
			company_id: appointment.company_id,
			customer_id: appointment.customer_id,
			issue_date: todayIn(settings.timezone),
			discount: 0,
			tax_rate: 0,
			items: [
				{
					product_id: appointment.product_id,
					name: appointment.service_name,
					description: `${appointment.date} ${appointment.start_time}-${appointment.end_time} · ${appointment.resource_name}`,
					quantity: 1,
					unit_price: appointment.price,
				},
			],
			created_by: userId,
		});

		if (!(await appointmentRepository.linkInvoice(id, appointment.invoice_id, invoice.id))) {
			// Lost a race with another request: do not leave a stray draft behind
			await deleteInvoice(invoice.id);
			throw new ConflictError('This appointment was changed at the same time. Try again.');
		}

		return this.getAppointmentById(id);
	}

	getCustomerOptions() {
		return getCustomerOptions();
	}

	getServiceOptions() {
		return getProductOptions();
	}

	// Resources

	getResources() {
		return appointmentRepository.findResources();
	}

	async createResource(data: TResourceRequest & { created_by?: string }) {
		await this.requireFreeName(data.name);
		await this.requireCompany(data.company_id);

		return appointmentRepository.createResource({ ...data, description: blankToNull(data.description) });
	}

	async updateResource(id: string, data: TResourceRequest & { updated_by?: string }) {
		await this.requireResource(id);
		await this.requireFreeName(data.name, id);
		await this.requireCompany(data.company_id);

		return appointmentRepository.updateResource(id, { ...data, description: blankToNull(data.description) });
	}

	async deleteResource(id: string) {
		await this.requireResource(id);

		if ((await appointmentRepository.countByResource(id)) > 0) {
			throw new ConflictError('This resource has appointments. Deactivate it instead.');
		}

		await appointmentRepository.deleteResource(id);
	}

	private async today() {
		return todayIn((await settingService.getSettings()).timezone);
	}

	/**
	 * Validates a booking. Rules about what may be newly booked (active records, past dates,
	 * opening hours) only apply to what changed, so old appointments stay editable.
	 */
	private async buildValues(data: TAppointmentRequest, current?: ReturnType<typeof present>) {
		const end_time = addMinutes(data.start_time, data.duration_minutes);
		const moved =
			!current ||
			current.resource_id !== data.resource_id ||
			current.date !== data.date ||
			current.start_time !== data.start_time ||
			current.end_time !== end_time;

		if (toMinutes(data.start_time) + data.duration_minutes > 24 * 60) {
			throw invalid('duration_minutes', 'An appointment must end on the day it starts');
		}

		const companyId = current?.company_id ?? (await companyForNewRecord());

		const customer = await findCustomer(data.customer_id);
		if (!customer || !isUsableBy(companyId, customer.company_id)) throw new NotFoundError('Customer');
		if (!customer.is_active && customer.id !== current?.customer_id) throw new ConflictError('Customer is inactive');

		const product = data.product_id ? await findProduct(data.product_id) : undefined;
		if (data.product_id && (!product || !isUsableBy(companyId, product.company_id))) {
			throw new NotFoundError('Product');
		}

		const resource = await this.requireResource(data.resource_id);
		if (!resource.is_active && resource.id !== current?.resource_id) throw new ConflictError('Resource is inactive');

		if (moved) {
			if (data.date !== current?.date && data.date < (await this.today())) {
				throw invalid('date', 'Appointments cannot be booked in the past');
			}

			const opening = openingOn(resource.hours, data.date);
			if (!opening) throw invalid('date', `${resource.name} is closed on this day`);
			if (data.start_time < opening.open || end_time > opening.close) {
				throw invalid('start_time', `${resource.name} is only open from ${opening.open} to ${opening.close} on this day`);
			}
		}

		return {
			company_id: companyId,
			customer_id: data.customer_id,
			resource_id: data.resource_id,
			product_id: data.product_id ?? null,
			service_name: data.service_name.trim(),
			price: Math.round(data.price * 100) / 100,
			date: data.date,
			start_time: data.start_time,
			end_time,
			notes: blankToNull(data.notes),
		};
	}

	private async requireCompany(id: string | null | undefined) {
		if (id && !(await findCompany(id))) throw new NotFoundError('Company');
	}

	private async requireResource(id: string) {
		const resource = await appointmentRepository.findResourceById(id);

		if (!resource) {
			throw new NotFoundError('Resource');
		}

		return resource;
	}

	private async requireFreeName(name: string, ownId?: string) {
		const other = await appointmentRepository.findResourceByName(name.trim());

		if (other && other.id !== ownId) {
			throw new ConflictError('A resource with this name already exists');
		}
	}
}

export const appointmentService = new AppointmentService();
