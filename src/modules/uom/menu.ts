import { Ruler } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'products', group: 'Configuration', title: 'Units of measure', url: '/gundala-admin/d/uom', icon: Ruler, permission: 'menu.uom.view' },
];

export default menu;
