import { Box } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'contacts', group: 'Directory', title: 'Company', url: '/gundala-admin/d/company', icon: Box, permission: 'menu.company.view' },
];

export default menu;
