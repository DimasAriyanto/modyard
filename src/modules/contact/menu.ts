import { Contact } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const menu: TModuleMenuItem[] = [
	{ area: 'contacts', group: 'Directory', title: 'Contact', url: '/gundala-admin/d/contact', icon: Contact, permission: 'menu.contact.view' },
];

export default menu;
