import type { LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import type { ComponentType, ReactNode } from 'react';
import type { TAppKey } from '@/constants/apps';
import type { TMenuPermissionKey } from '@/constants/permissions';
import type { TTransaction } from '@/server/events';

/** A sidebar entry contributed by a module (see `src/modules/<name>/menu.ts`) */
export type TModuleMenuItem = {
	/** Sidebar group label. Joins an existing group with the same label, otherwise creates one */
	group: string;
	/** The app (tile on the launcher) the entry belongs to, see `src/constants/apps.ts` */
	area: TAppKey;
	title: string;
	url: string;
	icon: LucideIcon;
	permission: TMenuPermissionKey;
	/** A screen of another module's data. It is listed, but does not open the app for someone who sees nothing else in it */
	borrowed?: boolean;
	/** Address of a core entry this screen includes, hidden for whoever sees this one */
	replaces?: string;
};

/** A dashboard block contributed by a module (see `src/modules/<name>/widgets.ts`) */
export type TModuleWidget = {
	id: string;
	/** The app whose dashboard shows the block */
	area: TAppKey;
	/** `stat` sits in the row of number cards, `panel` takes the full width below it */
	size: 'stat' | 'panel';
	/** Lower comes first, across all modules */
	order: number;
	/** With a list, holding any one of them is enough */
	permission: TMenuPermissionKey | readonly TMenuPermissionKey[];
	Component: ComponentType;
};

/**
 * Fills a module with demo data (see `src/modules/<name>/server/seed.ts`). Must leave existing
 * data alone, and returns a line saying what it did.
 */
export type TModuleSeed = () => Promise<string>;

/**
 * What a module shows at `/` (see `src/modules/<name>/home.tsx`). `null` means it has nothing
 * to show yet. At most one installed module may provide this.
 */
export type TModuleHome = () => Promise<{ metadata: Metadata; content: ReactNode } | null>;

/**
 * Fills the 404 page of the public site, inside its header and footer. `null` keeps the built-in one.
 * At most one installed module may provide this.
 */
export type TModuleNotFound = () => Promise<ReactNode | null>;

/**
 * Brings a module's data from the version before to this one (see `src/modules/<name>/upgrades/`).
 * Must be harmless on empty tables, because a new installation runs it too.
 */
export type TModuleUpgrade = (tx: TTransaction) => Promise<unknown>;

/** The version of an installed module and the upgrades that lead to it, by version number */
export type TModuleUpgrades = { module: string; version: number; upgrades: Record<number, TModuleUpgrade> };
