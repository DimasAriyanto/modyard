import { Wallet } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'invoicing', group: 'Billing', title: 'Payment', url: '/gundala-admin/d/payment', icon: Wallet, permission: 'menu.payment.view' },
];

export default menu;
