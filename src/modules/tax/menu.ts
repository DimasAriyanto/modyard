import { Percent } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'invoicing', group: 'Configuration', title: 'Tax', url: '/gundala-admin/d/tax', icon: Percent, permission: 'menu.tax.view' },
];

export default menu;
