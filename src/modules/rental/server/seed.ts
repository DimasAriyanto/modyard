import { eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { settingService } from '@/server/services';
import { todayIn } from '@/libs/dayjs';
import type { TModuleSeed } from '@/types/module';
import { listCustomers } from '../../contact/server/public';
import { addDays } from '../availability';
import type { TRentalAction } from '../contracts';
import { rentalRepository } from './repository';
import { RentalsTable } from './schema';
import { rentalService } from './service';

const UNITS = [
	{ name: 'Toyota Avanza', description: 'Manual, 7 seats', daily_rate: 350000, quantity: 1 },
	{ name: 'Automatic Scooter', daily_rate: 90000, quantity: 3 },
	{ name: '4-Person Tent', daily_rate: 75000, quantity: 5 },
	{ name: 'Mirrorless Camera', daily_rate: 200000, quantity: 2 },
];

type TPlan = { unit: number; quantity: number; start: number; end: number; actions: TRentalAction[]; backdate?: number };

const RENTALS: TPlan[] = [
	{ unit: 0, quantity: 1, start: 1, end: 4, actions: ['confirm'] },
	{ unit: 2, quantity: 2, start: 0, end: 2, actions: ['confirm', 'pickup'] },
	// Handed over today, then moved three days back so one rental shows as overdue
	{ unit: 1, quantity: 1, start: 0, end: 1, actions: ['confirm', 'pickup'], backdate: 3 },
	{ unit: 3, quantity: 1, start: 0, end: 1, actions: ['confirm', 'pickup', 'return'] },
	{ unit: 1, quantity: 2, start: 5, end: 7, actions: [] },
];

const seed: TModuleSeed = async () => {
	if ((await rentalRepository.findUnits()).length > 0) return 'skipped, already has data';

	const [customers, settings] = await Promise.all([listCustomers(10), settingService.getSettings()]);
	if (!customers.length) return 'skipped, needs customers';

	const today = todayIn(settings.timezone);
	const units = [];
	for (const unit of UNITS) {
		units.push(await rentalService.createUnit({ ...unit, is_active: true }));
	}

	for (const [index, plan] of RENTALS.entries()) {
		const rental = await rentalService.createRental({
			customer_id: customers[(index + 1) % customers.length].id,
			unit_id: units[plan.unit].id,
			quantity: plan.quantity,
			start_date: addDays(today, plan.start),
			end_date: addDays(today, plan.end),
			daily_rate: units[plan.unit].daily_rate,
		});
		for (const action of plan.actions) await rentalService.applyAction(rental.id, action);

		// The service refuses past dates, as it should for real bookings
		if (plan.backdate) {
			await db
				.update(RentalsTable)
				.set({ start_date: addDays(rental.start_date, -plan.backdate), end_date: addDays(rental.end_date, -plan.backdate) })
				.where(eq(RentalsTable.id, rental.id));
		}
	}

	return `${UNITS.length} units, ${RENTALS.length} rentals`;
};

export default seed;
