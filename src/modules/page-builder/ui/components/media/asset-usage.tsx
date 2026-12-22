'use client';

import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { describeUsagePlace, usageEditorPath } from '@/modules/page-builder/ui/media-usage';
import { useAssetUsage } from '@/modules/page-builder/ui/hooks/use-content';

/** The pages and posts that use a file, each with where in it. `compact` leaves the places out */
export function AssetUsage({ assetId, compact }: { assetId: string; compact?: boolean }) {
	const { data, isLoading, isError } = useAssetUsage(assetId);
	const pages = data?.data ?? [];

	if (isLoading) return <Skeleton className="h-10 w-full" />;
	if (isError) return <p className="text-destructive text-sm">Could not check where this file is used.</p>;
	if (pages.length === 0) return <p className="text-muted-foreground text-sm">Not used in any page or post.</p>;

	return (
		<ul className="grid max-h-48 gap-1 overflow-y-auto text-sm">
			{pages.map((entry) => (
				<li key={entry.id} className="flex flex-wrap items-baseline gap-x-2">
					<Link href={usageEditorPath(entry)} className="font-medium underline-offset-2 hover:underline">
						{entry.title}
					</Link>
					<span className="text-muted-foreground text-xs">
						{entry.type === 'post' ? 'Post' : 'Page'}, {entry.locale.toUpperCase()}
						{!compact && ` · ${[...new Set(entry.fields.map(describeUsagePlace))].join('; ')}`}
					</span>
				</li>
			))}
		</ul>
	);
}
