import {
	CalendarClock,
	Contact,
	Globe,
	KeyRound,
	Package,
	ReceiptText,
	Settings,
	type LucideIcon,
} from 'lucide-react';

/**
 * The apps of the admin, shown as tiles on the launcher at `/gundala-admin/d`. A module puts its menu
 * entries and dashboard widgets in one of them through `area`. An app only appears for a user who may see
 * at least one of its entries, so removing a module removes its tile.
 */
export const APPS = {
	website: { title: 'Website', description: 'Pages, posts, media, navigation and the look of the public site', icon: Globe },
	invoicing: { title: 'Invoicing', description: 'Invoices, payments and taxes', icon: ReceiptText },
	contacts: { title: 'Contacts', description: 'Customers, suppliers and the companies you run', icon: Contact },
	products: { title: 'Products', description: 'What you sell, and the units it is counted in', icon: Package },
	rental: { title: 'Rental', description: 'Rental orders, pickups and returns', icon: KeyRound },
	appointments: { title: 'Appointments', description: 'Bookings and the calendar', icon: CalendarClock },
	settings: { title: 'Settings', description: 'Users, roles, the audit log and application settings', icon: Settings },
} as const satisfies Record<string, { title: string; description: string; icon: LucideIcon }>;

export type TAppKey = keyof typeof APPS;

/** Launcher order */
export const APP_KEYS = Object.keys(APPS) as TAppKey[];

/** Where an app's dashboard lives */
export const appDashboardUrl = (app: TAppKey) => `/gundala-admin/d/apps/${app}`;
