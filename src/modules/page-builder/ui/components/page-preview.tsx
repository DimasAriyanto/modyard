'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { useBlockData, usePage } from '@/modules/page-builder/ui/hooks/use-page';
import { PageRenderer } from './page-renderer';

/** The saved draft as visitors would see it. The API only hands drafts to those who may manage pages */
export function PagePreview() {
	const { id } = useParams<{ id: string }>();
	const type = useSearchParams().get('type') === 'post' ? 'post' : 'page';
	const { data, isLoading, isError } = usePage(type, id);
	const blocks = useBlockData(data?.data.document ?? { sections: [] }, data?.data.locale ?? 'id');

	if (isLoading) return <Skeleton className="mx-auto my-12 h-[50vh] w-full max-w-7xl" />;
	if (isError || !data) return <p className="text-muted-foreground py-24 text-center">This preview is only available to page managers.</p>;

	return (
		<>
			<p className="bg-warning/10 text-warning px-4 py-2 text-center text-sm">Preview of the saved draft of &quot;{data.data.title}&quot;. Visitors do not see this.</p>
			<PageRenderer document={data.data.document} data={blocks} />
		</>
	);
}
