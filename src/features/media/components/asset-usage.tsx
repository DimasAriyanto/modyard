'use client';

import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useAssetUsage } from '../hooks/use-media';

/** The records that use a file, each with where in it. `compact` leaves the places out */
export function AssetUsage({ assetId, compact }: { assetId: string; compact?: boolean }) {
	const { data, isLoading, isError } = useAssetUsage(assetId);
	const records = data?.data ?? [];

	if (isLoading) return <Skeleton className="h-10 w-full" />;
	if (isError) return <p className="text-destructive text-sm">Could not check where this file is used.</p>;
	if (records.length === 0) return <p className="text-muted-foreground text-sm">Not used anywhere.</p>;

	return (
		<ul className="grid max-h-48 gap-1 overflow-y-auto text-sm">
			{records.map((record) => (
				<li key={`${record.kind}-${record.id}`} className="flex flex-wrap items-baseline gap-x-2">
					<Link href={record.href} className="font-medium underline-offset-2 hover:underline">
						{record.title}
					</Link>
					<span className="text-muted-foreground text-xs">
						{record.kind}
						{record.note && `, ${record.note}`}
						{!compact && record.places.length > 0 && ` · ${record.places.join('; ')}`}
					</span>
				</li>
			))}
		</ul>
	);
}
