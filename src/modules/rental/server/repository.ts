import { and, asc, count, desc, eq, getTableColumns, ilike, inArray, isNull, lt, ne, or } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { companyScope } from '../../company/server/public';
import { ContactsTable } from '../../contact/server/public';
import { InvoicesTable } from '../../invoice/server/public';
import { ProductsTable } from '../../product/server/public';
import type { TRentalStatus } from '../contracts';
import { RentalsTable, RentalUnitsTable, type TInsertRental, type TInsertUnit, type TSelectRental, type TSelectUnit } from './schema';

type TTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type TExecutor = TTransaction | typeof db;

export type TRentalFilter = { search?: string; status?: TRentalStatus; unitId?: string };

/** Statuses that hold stock; returned and cancelled rentals do not */
const HOLDING: TRentalStatus[] = ['pending', 'confirmed', 'active'];

/** An item with the name of its product */
export type TItem = Omit<TSelectUnit, 'name' | 'description'> & { name: string };

// The item's own `name` and `description` columns are no longer read
const unitColumns = () => {
	const { id, product_id, daily_rate, quantity, is_active, company_id, created_at, created_by, updated_at, updated_by } =
		getTableColumns(RentalUnitsTable);

	return { id, product_id, daily_rate, quantity, is_active, company_id, created_at, created_by, updated_at, updated_by, name: ProductsTable.name };
};

const now = () => new Date().toISOString();

// Rentals of the company being worked in; units are its own or shared (no company)
const rentalScope = () => companyScope(RentalsTable.company_id);
const unitScope = () => companyScope(RentalUnitsTable.company_id, { shared: true });

async function buildFilter({ search, status, unitId }: TRentalFilter) {
	const keyword = search ? `%${search}%` : undefined;

	return and(
		await rentalScope(),
		status ? eq(RentalsTable.status, status) : undefined,
		unitId ? eq(RentalsTable.unit_id, unitId) : undefined,
		keyword ? or(ilike(ContactsTable.name, keyword), ilike(ProductsTable.name, keyword)) : undefined,
	);
}

const selection = () =>
	db
		.select({
			...getTableColumns(RentalsTable),
			unit_name: ProductsTable.name,
			customer_name: ContactsTable.name,
			customer_phone: ContactsTable.phone,
			invoice_number: InvoicesTable.number,
			invoice_status: InvoicesTable.status,
		})
		.from(RentalsTable)
		.innerJoin(RentalUnitsTable, eq(RentalUnitsTable.id, RentalsTable.unit_id))
		.innerJoin(ContactsTable, eq(ContactsTable.id, RentalsTable.customer_id))
		.innerJoin(ProductsTable, eq(ProductsTable.id, RentalUnitsTable.product_id))
		.leftJoin(InvoicesTable, eq(InvoicesTable.id, RentalsTable.invoice_id));

export class RentalRepository {
	async findAll({ page, limit, ...filter }: TRentalFilter & { page: number; limit: number }) {
		return selection()
			.where(await buildFilter(filter))
			.orderBy(desc(RentalsTable.start_date), desc(RentalsTable.created_at))
			.limit(limit)
			.offset((page - 1) * limit);
	}

	async count(filter: TRentalFilter): Promise<number> {
		const [result] = await db
			.select({ total: count() })
			.from(RentalsTable)
			.innerJoin(RentalUnitsTable, eq(RentalUnitsTable.id, RentalsTable.unit_id))
			.innerJoin(ContactsTable, eq(ContactsTable.id, RentalsTable.customer_id))
			.innerJoin(ProductsTable, eq(ProductsTable.id, RentalUnitsTable.product_id))
			.where(await buildFilter(filter));

		return result.total;
	}

	async findById(id: string) {
		const [rental] = await selection().where(and(eq(RentalsTable.id, id), await rentalScope())).limit(1);

		return rental;
	}

	/** Rentals in any of the statuses, the earliest return date first */
	async findByStatus(statuses: TRentalStatus[]) {
		return selection().where(and(inArray(RentalsTable.status, statuses), await rentalScope())).orderBy(asc(RentalsTable.end_date), asc(ContactsTable.name));
	}

	/** Rentals holding stock that start before `before`, optionally for one unit and without one rental */
	async findHolding({ unitId, excludeId, before }: { unitId?: string; excludeId?: string; before?: string }, executor: TExecutor = db) {
		return executor
			.select()
			.from(RentalsTable)
			.where(
				and(
					inArray(RentalsTable.status, HOLDING),
					unitId ? eq(RentalsTable.unit_id, unitId) : undefined,
					excludeId ? ne(RentalsTable.id, excludeId) : undefined,
					before ? lt(RentalsTable.start_date, before) : undefined,
				),
			);
	}

	/**
	 * Runs `work` with the unit row locked, so concurrent bookings of the same unit wait for
	 * each other and cannot both take the last item. `work` aborts the change by throwing.
	 */
	async withUnitLock<T>(unitId: string, work: (tx: TTransaction, unit: TItem | undefined) => Promise<T>) {
		return db.transaction(async (tx) => {
			// Locks the item only; the product stays free to edit
			await tx.select({ id: RentalUnitsTable.id }).from(RentalUnitsTable).where(eq(RentalUnitsTable.id, unitId)).for('update');
			const [unit] = await tx
				.select(unitColumns())
				.from(RentalUnitsTable)
				.innerJoin(ProductsTable, eq(ProductsTable.id, RentalUnitsTable.product_id))
				.where(eq(RentalUnitsTable.id, unitId));

			return work(tx, unit);
		});
	}

	async insert(tx: TTransaction, data: TInsertRental): Promise<TSelectRental> {
		const [rental] = await tx.insert(RentalsTable).values(data).returning();

		return rental;
	}

	/** Updates only while the status is still `from`. Returns `undefined` otherwise */
	async updateIfStatus(id: string, from: TRentalStatus, data: Partial<TInsertRental>, executor: TExecutor = db) {
		const [rental] = await executor
			.update(RentalsTable)
			.set({ ...data, updated_at: now() })
			.where(and(eq(RentalsTable.id, id), eq(RentalsTable.status, from)))
			.returning();

		return rental;
	}

	/** Links a new invoice, unless someone else linked one since `previousId` was read */
	async linkInvoice(id: string, previousId: string | null, invoiceId: string): Promise<boolean> {
		const result = await db
			.update(RentalsTable)
			.set({ invoice_id: invoiceId, updated_at: now() })
			.where(
				and(
					eq(RentalsTable.id, id),
					ne(RentalsTable.status, 'cancelled'),
					previousId ? eq(RentalsTable.invoice_id, previousId) : isNull(RentalsTable.invoice_id),
				),
			)
			.returning({ id: RentalsTable.id });

		return result.length > 0;
	}

	// Units

	private units() {
		return db.select(unitColumns()).from(RentalUnitsTable).innerJoin(ProductsTable, eq(ProductsTable.id, RentalUnitsTable.product_id));
	}

	async findUnits() {
		return this.units().where(await unitScope()).orderBy(asc(ProductsTable.name));
	}

	async findUnitById(id: string) {
		const [unit] = await this.units().where(and(eq(RentalUnitsTable.id, id), await unitScope())).limit(1);

		return unit;
	}

	/** In any company: names and products are taken once */
	async findUnitByName(name: string) {
		const [unit] = await this.units().where(ilike(ProductsTable.name, name.replace(/[\\%_]/g, '\\$&'))).limit(1);

		return unit;
	}

	async findUnitByProduct(productId: string) {
		const [unit] = await db.select().from(RentalUnitsTable).where(eq(RentalUnitsTable.product_id, productId)).limit(1);

		return unit;
	}

	async createUnit(data: TInsertUnit) {
		const [unit] = await db.insert(RentalUnitsTable).values(data).returning();

		return unit;
	}

	async updateUnit(tx: TTransaction, id: string, data: Partial<TInsertUnit>) {
		const [unit] = await tx
			.update(RentalUnitsTable)
			.set({ ...data, updated_at: now() })
			.where(eq(RentalUnitsTable.id, id))
			.returning();

		return unit;
	}

	async countByUnit(unitId: string): Promise<number> {
		const [result] = await db.select({ total: count() }).from(RentalsTable).where(eq(RentalsTable.unit_id, unitId));

		return result.total;
	}

	async deleteUnit(id: string) {
		await db.delete(RentalUnitsTable).where(eq(RentalUnitsTable.id, id));
	}
}

export const rentalRepository = new RentalRepository();
