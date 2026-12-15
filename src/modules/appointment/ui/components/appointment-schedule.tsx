'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import dayjs from '@/libs/dayjs';
import type { TAppointment } from '@/modules/appointment/contracts';
import { useSchedule } from '@/modules/appointment/ui/hooks/use-appointment';
import { AppointmentStatus } from './appointment-status';

interface AppointmentScheduleProps {
	/** `null` shows today */
	date: string | null;
	onDateChange: (date: string | null) => void;
	renderActions: (appointment: TAppointment) => ReactNode;
	/** Omit to hide the booking buttons */
	onBook?: (defaults: { date: string; resource_id: string }) => void;
}

export function AppointmentSchedule({ date, onDateChange, renderActions, onBook }: AppointmentScheduleProps) {
	const { data, isLoading, isError } = useSchedule(date ?? undefined);
	const schedule = data?.data;
	const day = date ?? schedule?.date ?? '';
	const shift = (days: number) => day && onDateChange(dayjs.utc(day).add(days, 'day').format('YYYY-MM-DD'));

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<Button variant="outline" size="sm" className="h-9 w-9 p-0" onClick={() => shift(-1)} aria-label="Previous day">
					<ChevronLeft className="size-4" />
				</Button>
				<Input type="date" aria-label="Schedule date" className="w-auto" value={day} onChange={(e) => onDateChange(e.target.value || null)} />
				<Button variant="outline" size="sm" className="h-9 w-9 p-0" onClick={() => shift(1)} aria-label="Next day">
					<ChevronRight className="size-4" />
				</Button>
				<Button variant="ghost" size="sm" onClick={() => onDateChange(null)}>Today</Button>
				{day && <span className="text-sm text-muted-foreground">{dayjs(day).format('dddd, DD MMM YYYY')}</span>}
			</div>

			{isLoading ? (
				<Skeleton className="h-48 w-full" />
			) : isError || !schedule ? (
				<p className="text-sm text-destructive">Failed to load the schedule.</p>
			) : schedule.resources.length === 0 ? (
				<p className="text-sm text-muted-foreground">No resources yet. Add one to start booking.</p>
			) : (
				<div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
					{schedule.resources.map((resource) => {
						const booked = schedule.appointments.filter((appointment) => appointment.resource_id === resource.id);
						return (
							<Card key={resource.id}>
								<CardHeader className="flex flex-row items-start justify-between gap-2">
									<div className="min-w-0">
										<CardTitle className="truncate text-base">{resource.name}</CardTitle>
										<p className="text-xs text-muted-foreground">
											{resource.opening ? `Open ${resource.opening.open} – ${resource.opening.close}` : 'Closed'}
										</p>
									</div>
									{onBook && resource.opening && (
										<Button
											variant="outline"
											size="sm"
											className="h-8 w-8 shrink-0 p-0"
											onClick={() => onBook({ date: schedule.date, resource_id: resource.id })}
											aria-label={`Book ${resource.name}`}
										>
											<Plus className="size-4" />
										</Button>
									)}
								</CardHeader>
								<CardContent className="grid gap-2">
									{booked.length === 0 ? (
										<p className="text-sm text-muted-foreground">No bookings.</p>
									) : (
										booked.map((appointment) => (
											<div key={appointment.id} className="grid gap-1 rounded-md border p-3">
												<div className="flex items-center justify-between gap-2">
													<span className="text-sm font-semibold tabular-nums">{appointment.start_time} – {appointment.end_time}</span>
													<AppointmentStatus status={appointment.status} />
												</div>
												<p className="truncate text-sm">{appointment.customer_name}</p>
												<p className="truncate text-xs text-muted-foreground">{appointment.service_name}</p>
												{renderActions(appointment)}
											</div>
										))
									)}
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}
		</div>
	);
}
