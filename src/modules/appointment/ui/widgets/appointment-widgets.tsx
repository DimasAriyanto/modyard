'use client';

import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppointmentSummary } from '@/modules/appointment/ui/hooks/use-appointment';
import { AppointmentStatus } from '@/modules/appointment/ui/components/appointment-status';

const PAGE_URL = '/gundala-admin/d/appointment';
const LIST_SIZE = 8;

export function TodayCountWidget() {
	const { data, isLoading, isError } = useAppointmentSummary();
	const today = data?.data?.today;

	return (
		<StatCard
			icon={CalendarClock}
			label="Appointments Today"
			value={today ? today.total : '-'}
			hint={isError ? 'Failed to load' : today && `${today.pending} awaiting confirmation`}
			href={PAGE_URL}
			isLoading={isLoading}
		/>
	);
}

export function TodayListWidget() {
	const { data, isLoading, isError } = useAppointmentSummary();
	const summary = data?.data;
	const remaining = summary ? summary.appointments.length - LIST_SIZE : 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Today&apos;s Appointments</CardTitle>
			</CardHeader>
			<CardContent>
				{isLoading ? (
					<Skeleton className="h-10 w-full" />
				) : isError || !summary ? (
					<p className="text-sm text-destructive">Failed to load.</p>
				) : summary.appointments.length === 0 ? (
					<p className="text-sm text-muted-foreground">Nothing left to handle today.</p>
				) : (
					<div className="divide-y">
						{summary.appointments.slice(0, LIST_SIZE).map((appointment) => (
							<Link key={appointment.id} href={PAGE_URL} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 hover:opacity-80">
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">
										<span className="tabular-nums">{appointment.start_time}</span> — {appointment.customer_name}
									</p>
									<p className="truncate text-xs text-muted-foreground">{appointment.service_name} · {appointment.resource_name}</p>
								</div>
								<AppointmentStatus status={appointment.status} />
							</Link>
						))}
						{remaining > 0 && <p className="pt-3 text-xs text-muted-foreground">and {remaining} more</p>}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
