import { Box } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ group: 'Business', title: 'Company', url: '/gundala-admin/d/company', icon: Box, permission: 'menu.company.view' },
];

export default menu;
