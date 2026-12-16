import { Package, ReceiptText } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'invoicing', group: 'Billing', title: 'Invoice', url: '/gundala-admin/d/invoice', icon: ReceiptText, permission: 'menu.invoice.view' },
	{ area: 'invoicing', group: 'Catalog', title: 'Products', url: '/gundala-admin/d/invoice/products', icon: Package, permission: 'menu.product.view', borrowed: true },
];

export default menu;
