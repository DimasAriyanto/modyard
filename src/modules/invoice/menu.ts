import { ReceiptText } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'invoicing', group: 'Billing', title: 'Invoice', url: '/gundala-admin/d/invoice', icon: ReceiptText, permission: 'menu.invoice.view' },
];

export default menu;
