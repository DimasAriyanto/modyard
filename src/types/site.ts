/** What a module may add around the public site. The core renders it; without a module it uses its own defaults */
import type { Metadata, MetadataRoute } from 'next';

export type TSiteLink = {
	id: string;
	title: string;
	description: string;
	/** `null` for a heading that only groups its children */
	href: string | null;
	newTab: boolean;
	/** Children open as a wide panel instead of a list */
	mega: boolean;
	children: TSiteLink[];
};

export type TSiteButton = {
	id: string;
	label: string;
	url: string;
	newTab: boolean;
	variant: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link';
	size: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';
	/** Name of a lucide icon, empty for none */
	icon: string;
};

/** A number besides the first one, which is part of the application settings */
export type TSitePhone = { kind: 'phone' | 'mobile' | 'whatsapp'; number: string; extension: string };

export type TSiteHeader = {
	/** `classic` logo left and links right, `stacked` with a bar above, `centered` links on their own row, `actions` links left, logo centered, buttons right */
	layout: 'classic' | 'stacked' | 'centered' | 'actions';
	sticky: boolean;
	main: TSiteLink[];
	/** Shown in the bar of the `stacked` layout */
	secondary: TSiteLink[];
	buttons: TSiteButton[];
	/** Shown under the name in the layouts with room for it */
	tagline?: string;
	/** Extension of the phone number of the settings */
	phoneExtension?: string;
};

export type TSiteFooter = {
	layout: 'columns' | 'compact' | 'centered';
	showMenu: boolean;
	menuColumns: number;
	main: TSiteLink[];
	/** Small links beside the copyright. Empty keeps the core ones */
	secondary: TSiteLink[];
	showSocialLinks: boolean;
	showCopyright: boolean;
	copyrightText: string;
	/** Extra lines of the contact column */
	address: string;
	phoneExtension: string;
	phones: TSitePhone[];
	mapUrl: string | null;
	tagline: string;
};

export type TSiteColors = { accent: string; background: string; foreground: string; muted: string };

export type TSite = {
	header: TSiteHeader;
	footer: TSiteFooter;
	/** Whether pages and posts show a trail above their content */
	breadcrumb: boolean;
	/** Empty strings keep the default */
	colors: TSiteColors;
	/** Styles for the whole site that the module makes from its own settings, such as the font. Empty when nothing was changed */
	style?: string;
	/** Number of the chat button; empty uses the phone number of the settings */
	whatsapp: string;
	metadata: Metadata;
};

export type TModuleSite = (locale: string) => Promise<TSite | null>;
export type TModuleSitemap = (appUrl: string) => Promise<MetadataRoute.Sitemap>;
