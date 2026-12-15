'use client';

import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import dayjs from '@/libs/dayjs';
import { RentalStatus } from '@/modules/rental/ui/components/rental-status';
import { useRentalSummary } from '@/modules/rental/ui/hooks/use-rental';

const LIST_URL = '/gundala-admin/d/rental?view=list&status=active';
const LIST_SIZE = 8;

export function UnitsOutWidget() {
	const { data, isLoading, isError } = useRentalSummary();
	const summary = data?.data;

	return (
		<StatCard
			icon={KeyRound}
			label="Items Rented Out"
			value={summary ? summary.out.quantity : '-'}
			hint={
				isError
					? 'Failed to load'
					: summary && [`${summary.pickups_today} to hand over`, summary.overdue > 0 && `${summary.overdue} overdue`].filter(Boolean).join(' · ')
			}
			href={LIST_URL}
			isLoading={isLoading}
		/>
	);
}

export function ReturnsDueWidget() {
	const { data, isLoading, isError } = useRentalSummary();
	const summary = data?.data;
	const remaining = summary ? summary.returns_due.length - LIST_SIZE : 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Returns Due</CardTitle>
			</CardHeader>
			<CardContent>
				{isLoading ? (
					<Skeleton className="h-10 w-full" />
				) : isError || !summary ? (
					<p className="text-sm text-destructive">Failed to load.</p>
				) : summary.returns_due.length === 0 ? (
					<p className="text-sm text-muted-foreground">Nothing due back.</p>
				) : (
					<div className="divide-y">
						{summary.returns_due.slice(0, LIST_SIZE).map((rental) => (
							<Link key={rental.id} href={LIST_URL} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 hover:opacity-80">
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">
										{rental.quantity > 1 && `${rental.quantity} × `}
										{rental.unit_name} — {rental.customer_name}
									</p>
									<p className="text-xs text-muted-foreground">
										Due {dayjs(rental.end_date).format('DD MMM YYYY')}
										{rental.late_days > 0 && <span className="text-destructive"> · {rental.late_days} {rental.late_days === 1 ? 'day' : 'days'} late</span>}
									</p>
								</div>
								<RentalStatus rental={rental} />
							</Link>
						))}
						{remaining > 0 && <p className="pt-3 text-xs text-muted-foreground">and {remaining} more</p>}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
