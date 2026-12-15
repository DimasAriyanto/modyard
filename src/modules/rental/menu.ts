import { KeyRound } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'rental', group: 'Rental', title: 'Rental', url: '/gundala-admin/d/rental', icon: KeyRound, permission: 'menu.rental.view' },
];

export default menu;
