import { and, asc, count, desc, eq, getTableColumns, gt, ilike, inArray, isNull, lt, ne, or } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { companyScope } from '../../company/server/public';
import { ContactsTable } from '../../contact/server/public';
import { InvoicesTable } from '../../invoice/server/public';
import type { TAppointmentStatus } from '../contracts';
import {
	AppointmentResourcesTable,
	AppointmentsTable,
	type TInsertAppointment,
	type TInsertResource,
	type TSelectAppointment,
} from './schema';

type TTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type TAppointmentFilter = { search?: string; status?: TAppointmentStatus; resourceId?: string; date?: string };

type TSlot = { resource_id: string; date: string; start_time: string; end_time: string };

/** Statuses that keep a resource busy; cancelled and no-show free the slot again */
const BLOCKING: TAppointmentStatus[] = ['pending', 'confirmed', 'completed'];

const now = () => new Date().toISOString();

// Appointments of the company being worked in; resources are its own or shared (no company)
const appointmentScope = () => companyScope(AppointmentsTable.company_id);
const resourceScope = () => companyScope(AppointmentResourcesTable.company_id, { shared: true });

async function buildFilter({ search, status, resourceId, date }: TAppointmentFilter) {
	const keyword = search ? `%${search}%` : undefined;

	return and(
		await appointmentScope(),
		status ? eq(AppointmentsTable.status, status) : undefined,
		resourceId ? eq(AppointmentsTable.resource_id, resourceId) : undefined,
		date ? eq(AppointmentsTable.date, date) : undefined,
		keyword ? or(ilike(ContactsTable.name, keyword), ilike(AppointmentsTable.service_name, keyword)) : undefined,
	);
}

const selection = () =>
	db
		.select({
			...getTableColumns(AppointmentsTable),
			resource_name: AppointmentResourcesTable.name,
			customer_name: ContactsTable.name,
			customer_phone: ContactsTable.phone,
			invoice_number: InvoicesTable.number,
			invoice_status: InvoicesTable.status,
		})
		.from(AppointmentsTable)
		.innerJoin(AppointmentResourcesTable, eq(AppointmentResourcesTable.id, AppointmentsTable.resource_id))
		.innerJoin(ContactsTable, eq(ContactsTable.id, AppointmentsTable.customer_id))
		.leftJoin(InvoicesTable, eq(InvoicesTable.id, AppointmentsTable.invoice_id));

export class AppointmentRepository {
	async findAll({ page, limit, ...filter }: TAppointmentFilter & { page: number; limit: number }) {
		return selection()
			.where(await buildFilter(filter))
			.orderBy(desc(AppointmentsTable.date), desc(AppointmentsTable.start_time), desc(AppointmentsTable.created_at))
			.limit(limit)
			.offset((page - 1) * limit);
	}

	async count(filter: TAppointmentFilter): Promise<number> {
		const [result] = await db
			.select({ total: count() })
			.from(AppointmentsTable)
			.innerJoin(ContactsTable, eq(ContactsTable.id, AppointmentsTable.customer_id))
			.where(await buildFilter(filter));

		return result.total;
	}

	async findById(id: string) {
		const [appointment] = await selection().where(and(eq(AppointmentsTable.id, id), await appointmentScope())).limit(1);

		return appointment;
	}

	/** Appointments occupying a day, earliest first */
	async findByDate(date: string) {
		return selection()
			.where(and(eq(AppointmentsTable.date, date), inArray(AppointmentsTable.status, BLOCKING), await appointmentScope()))
			.orderBy(asc(AppointmentsTable.start_time), asc(AppointmentResourcesTable.name));
	}

	/**
	 * Runs `write` only if the slot is free. Locking the resource row first makes concurrent
	 * bookings of the same resource wait for each other, so two cannot both pass the check.
	 * Returns `{ taken }` with the appointment in the way, otherwise `{ result }`.
	 */
	async withFreeSlot<T>(slot: TSlot, excludeId: string | null, write: (tx: TTransaction) => Promise<T>) {
		return db.transaction(async (tx) => {
			await tx.select().from(AppointmentResourcesTable).where(eq(AppointmentResourcesTable.id, slot.resource_id)).for('update');

			const [taken] = await tx
				.select({ start_time: AppointmentsTable.start_time, end_time: AppointmentsTable.end_time })
				.from(AppointmentsTable)
				.where(
					and(
						eq(AppointmentsTable.resource_id, slot.resource_id),
						eq(AppointmentsTable.date, slot.date),
						inArray(AppointmentsTable.status, BLOCKING),
						// Overlap: touching ends (10:00 after 09:00-10:00) is fine
						lt(AppointmentsTable.start_time, slot.end_time),
						gt(AppointmentsTable.end_time, slot.start_time),
						excludeId ? ne(AppointmentsTable.id, excludeId) : undefined,
					),
				)
				.limit(1);

			return taken ? { taken } : { result: await write(tx) };
		});
	}

	async insert(tx: TTransaction, data: TInsertAppointment): Promise<TSelectAppointment> {
		const [appointment] = await tx.insert(AppointmentsTable).values(data).returning();

		return appointment;
	}

	/** Updates only while the status is one of `from`. Returns `undefined` otherwise */
	async updateIfStatus(id: string, from: TAppointmentStatus[], data: Partial<TInsertAppointment>, tx: TTransaction | typeof db = db) {
		const [appointment] = await tx
			.update(AppointmentsTable)
			.set({ ...data, updated_at: now() })
			.where(and(eq(AppointmentsTable.id, id), inArray(AppointmentsTable.status, from)))
			.returning();

		return appointment;
	}

	/** Links a new invoice, unless someone else linked one since `previousId` was read */
	async linkInvoice(id: string, previousId: string | null, invoiceId: string): Promise<boolean> {
		const result = await db
			.update(AppointmentsTable)
			.set({ invoice_id: invoiceId, updated_at: now() })
			.where(
				and(
					eq(AppointmentsTable.id, id),
					ne(AppointmentsTable.status, 'cancelled'),
					previousId ? eq(AppointmentsTable.invoice_id, previousId) : isNull(AppointmentsTable.invoice_id),
				),
			)
			.returning({ id: AppointmentsTable.id });

		return result.length > 0;
	}

	// Resources

	async findResources() {
		return db.select().from(AppointmentResourcesTable).where(await resourceScope()).orderBy(asc(AppointmentResourcesTable.name));
	}

	async findResourceById(id: string) {
		const [resource] = await db.select().from(AppointmentResourcesTable).where(and(eq(AppointmentResourcesTable.id, id), await resourceScope())).limit(1);

		return resource;
	}

	async findResourceByName(name: string) {
		const [resource] = await db.select().from(AppointmentResourcesTable).where(eq(AppointmentResourcesTable.name, name)).limit(1);

		return resource;
	}

	async createResource(data: TInsertResource) {
		const [resource] = await db.insert(AppointmentResourcesTable).values(data).returning();

		return resource;
	}

	async updateResource(id: string, data: Partial<TInsertResource>) {
		const [resource] = await db
			.update(AppointmentResourcesTable)
			.set({ ...data, updated_at: now() })
			.where(eq(AppointmentResourcesTable.id, id))
			.returning();

		return resource;
	}

	async countByResource(resourceId: string): Promise<number> {
		const [result] = await db.select({ total: count() }).from(AppointmentsTable).where(eq(AppointmentsTable.resource_id, resourceId));

		return result.total;
	}

	async deleteResource(id: string) {
		await db.delete(AppointmentResourcesTable).where(eq(AppointmentResourcesTable.id, id));
	}
}

export const appointmentRepository = new AppointmentRepository();
