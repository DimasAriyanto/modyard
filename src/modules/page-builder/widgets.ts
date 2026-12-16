import type { TModuleWidget } from '@/types/module';
import { DraftsWidget, MediaFilesWidget, PublishedPagesWidget, PublishedPostsWidget, UnreadSubmissionsWidget, WebsiteActivityWidget } from './ui/widgets/website-widgets';

const content = ['menu.page.view', 'menu.post.view'] as const;

const widgets: TModuleWidget[] = [
	{ id: 'website.published-pages', area: 'website', size: 'stat', order: 10, permission: 'menu.page.view', Component: PublishedPagesWidget },
	{ id: 'website.published-posts', area: 'website', size: 'stat', order: 20, permission: 'menu.post.view', Component: PublishedPostsWidget },
	{ id: 'website.drafts', area: 'website', size: 'stat', order: 30, permission: content, Component: DraftsWidget },
	{ id: 'website.media', area: 'website', size: 'stat', order: 40, permission: 'menu.media.view', Component: MediaFilesWidget },
	{ id: 'website.submissions', area: 'website', size: 'stat', order: 45, permission: 'menu.form.view', Component: UnreadSubmissionsWidget },
	{ id: 'website.activity', area: 'website', size: 'panel', order: 10, permission: content, Component: WebsiteActivityWidget },
];

export default widgets;
