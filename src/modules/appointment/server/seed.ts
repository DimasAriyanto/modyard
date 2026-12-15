import { settingService } from '@/server/services';
import { WEEKDAYS } from '@/contracts';
import dayjs, { todayIn } from '@/libs/dayjs';
import type { TModuleSeed } from '@/types/module';
import { listCustomers } from '../../contact/server/public';
import { listProducts } from '../../product/server/public';
import { appointmentRepository } from './repository';
import { appointmentService } from './service';

const RESOURCES = [
	{ name: 'Kursi 1', description: 'Rina' },
	{ name: 'Kursi 2', description: 'Doni' },
	{ name: 'Ruang Perawatan', description: 'Lantai 2' },
];

type TPlan = { resource: number; day: number; start: string; actions: ('confirm' | 'complete' | 'cancel')[]; invoice?: boolean };

const BOOKINGS: TPlan[] = [
	{ resource: 0, day: 0, start: '09:00', actions: ['confirm', 'complete'], invoice: true },
	{ resource: 0, day: 0, start: '11:00', actions: ['confirm'] },
	{ resource: 1, day: 0, start: '13:00', actions: [] },
	{ resource: 2, day: 0, start: '15:00', actions: ['confirm'] },
	{ resource: 0, day: 1, start: '10:00', actions: ['confirm'] },
	{ resource: 1, day: 1, start: '14:00', actions: [] },
	{ resource: 2, day: 2, start: '09:00', actions: ['cancel'] },
];

const seed: TModuleSeed = async () => {
	if ((await appointmentRepository.findResources()).length > 0) return 'skipped, already has data';

	const [customers, products, settings] = await Promise.all([
		listCustomers(10),
		listProducts(20),
		settingService.getSettings(),
	]);
	if (!customers.length || !products.length) return 'skipped, needs customers and products';

	const services = products.filter((product) => product.type === 'service');
	const offered = services.length ? services : products;
	const today = todayIn(settings.timezone);
	// Open every day, so the demo works whichever weekday it is run on
	const hours = WEEKDAYS.map((day) => ({ day, is_closed: false, open_time: '08:00', close_time: '20:00' }));

	const resources = [];
	for (const resource of RESOURCES) {
		resources.push(await appointmentService.createResource({ ...resource, hours, is_active: true }));
	}

	for (const [index, plan] of BOOKINGS.entries()) {
		const service = offered[index % offered.length];
		const appointment = await appointmentService.createAppointment({
			customer_id: customers[index % customers.length].id,
			resource_id: resources[plan.resource].id,
			product_id: service.id,
			service_name: service.name,
			price: service.price,
			date: dayjs.utc(today).add(plan.day, 'day').format('YYYY-MM-DD'),
			start_time: plan.start,
			duration_minutes: 60,
		});
		for (const action of plan.actions) await appointmentService.applyAction(appointment.id, action);
		if (plan.invoice) await appointmentService.createInvoice(appointment.id);
	}

	return `${RESOURCES.length} resources, ${BOOKINGS.length} appointments`;
};

export default seed;
