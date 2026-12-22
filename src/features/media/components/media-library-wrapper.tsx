'use client';

import { PageHeader } from '@/components/page-header';
import { MediaBrowser } from './media-browser';

export function MediaLibraryWrapper() {
	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: 'Media Library' }]}
				title="Media Library"
				description="Every picture, video and document used on the website."
			/>
			<MediaBrowser />
		</>
	);
}
