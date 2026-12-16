import { CalendarClock, Scissors } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'appointments', group: 'Appointments', title: 'Appointment', url: '/gundala-admin/d/appointment', icon: CalendarClock, permission: 'menu.appointment.view' },
	{ area: 'appointments', group: 'Catalog', title: 'Services', url: '/gundala-admin/d/appointment/services', icon: Scissors, permission: 'menu.product.view', borrowed: true },
];

export default menu;
