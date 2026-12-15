import { Package } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'products', group: 'Catalog', title: 'Product', url: '/gundala-admin/d/product', icon: Package, permission: 'menu.product.view' },
];

export default menu;
