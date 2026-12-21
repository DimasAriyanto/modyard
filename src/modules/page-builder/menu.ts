import { ClipboardList, Download, GalleryHorizontalEnd, Images, Info, Inbox, ListTree, Menu, Milestone, Newspaper, Palette, PanelsTopLeft, SearchCheck, Tags } from 'lucide-react';
import type { TModuleMenuItem } from '@/types/module';

const base = '/gundala-admin/d';
const website = { area: 'website', group: 'Content' } as const;
const files = { area: 'website', group: 'Files' } as const;
const navigation = { area: 'website', group: 'Navigation' } as const;
const settings = { area: 'website', group: 'Website settings' } as const;

const menu: TModuleMenuItem[] = [
	{ ...website, title: 'Posts', url: `${base}/posts`, icon: Newspaper, permission: 'menu.post.view' },
	{ ...website, title: 'Categories', url: `${base}/post-categories`, icon: Tags, permission: 'menu.post.view' },
	{ ...website, title: 'Pages', url: `${base}/page-builder`, icon: PanelsTopLeft, permission: 'menu.page.view' },
	{ ...website, title: 'Forms', url: `${base}/forms`, icon: ClipboardList, permission: 'menu.form.view' },
	{ ...website, title: 'Submissions', url: `${base}/submissions`, icon: Inbox, permission: 'menu.form.view' },
	{ ...files, title: 'Media Library', url: `${base}/media`, icon: Images, permission: 'menu.media.view' },
	{ ...files, title: 'Galleries', url: `${base}/albums`, icon: GalleryHorizontalEnd, permission: 'menu.album.view' },
	{ ...files, title: 'Download Center', url: `${base}/downloads`, icon: Download, permission: 'menu.download.view' },
	{ ...navigation, title: 'Menu Groups', url: `${base}/menu-groups`, icon: ListTree, permission: 'menu.navigation.view' },
	{ ...navigation, title: 'Menu', url: `${base}/menu-builder`, icon: Menu, permission: 'menu.navigation.view' },
	{ ...navigation, title: 'Redirects', url: `${base}/redirects`, icon: Milestone, permission: 'menu.redirect.view' },
	{ ...settings, title: 'Theme', url: `${base}/theme`, icon: Palette, permission: 'menu.appearance.view', replaces: `${base}/appearance` },
	{ ...settings, title: 'Information', url: `${base}/information`, icon: Info, permission: 'menu.appearance.view', replaces: `${base}/contact-social` },
	{ ...settings, title: 'SEO', url: `${base}/seo`, icon: SearchCheck, permission: 'menu.seo.view', replaces: `${base}/analytics` },
];

export default menu;
