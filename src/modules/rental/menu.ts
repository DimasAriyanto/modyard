import { CalendarDays, ClipboardList, KeyRound } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const rental = { area: 'rental', group: 'Rental', permission: 'menu.rental.view' } as const;
const base = '/gundala-admin/d/rental';

const menu: TModuleMenuItem[] = [
	{ ...rental, title: 'Orders', url: base, icon: ClipboardList },
	{ ...rental, title: 'Schedule', url: `${base}/schedule`, icon: CalendarDays },
	{ ...rental, title: 'Items', url: `${base}/items`, icon: KeyRound },
];

export default menu;
