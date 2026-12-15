import { Box } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

// `area` is the app on the launcher this screen belongs to, see src/constants/apps.ts
const menu: TModuleMenuItem[] = [
	{ area: 'settings', group: 'Business', title: '__Title__', url: '/gundala-admin/d/__kebab__', icon: Box, permission: 'menu.__kebab__.view' },
];

export default menu;
