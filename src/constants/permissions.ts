import { MODULE_PERMISSIONS } from '@/modules/_generated/permissions';

export const MENU_PERMISSIONS = [
	{ key: 'menu.dashboard.view', menu: 'Dashboard', action: 'view' },
	{ key: 'menu.user.view', menu: 'User', action: 'view' },
	{ key: 'menu.user.manage', menu: 'User', action: 'manage' },
	{ key: 'menu.role.view', menu: 'Role', action: 'view' },
	{ key: 'menu.role.manage', menu: 'Role', action: 'manage' },
	{ key: 'menu.audit.view', menu: 'Audit log', action: 'view' },
	{ key: 'menu.media.view', menu: 'Media', action: 'view' },
	{ key: 'menu.media.manage', menu: 'Media', action: 'manage' },
	// Installed modules (src/modules)
	...MODULE_PERMISSIONS,
	{ key: 'menu.settings.view', menu: 'Settings', action: 'view' },
	{ key: 'menu.settings.manage', menu: 'Settings', action: 'manage' },
] as const;

export type TMenuPermissionKey = (typeof MENU_PERMISSIONS)[number]['key'];
