'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import dayjs from '@/libs/dayjs';
import { cn } from '@/libs/utils';
import { addDays } from '@/modules/rental/availability';
import { useAvailability } from '@/modules/rental/ui/hooks/use-rental';

const STEP = 7;

interface RentalAvailabilityProps {
	/** `null` starts today */
	from: string | null;
	onFromChange: (from: string | null) => void;
	/** Omit to make the grid read-only */
	onBook?: (defaults: { unit_id: string; start_date: string }) => void;
}

export function RentalAvailability({ from, onFromChange, onBook }: RentalAvailabilityProps) {
	const { data, isLoading, isError } = useAvailability(from ?? undefined);
	const grid = data?.data;
	const start = from ?? grid?.from ?? '';

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<Button variant="outline" size="sm" className="h-9 w-9 p-0" onClick={() => start && onFromChange(addDays(start, -STEP))} aria-label="Previous week">
					<ChevronLeft className="size-4" />
				</Button>
				<Input type="date" aria-label="First day shown" className="w-auto" value={start} onChange={(e) => onFromChange(e.target.value || null)} />
				<Button variant="outline" size="sm" className="h-9 w-9 p-0" onClick={() => start && onFromChange(addDays(start, STEP))} aria-label="Next week">
					<ChevronRight className="size-4" />
				</Button>
				<Button variant="ghost" size="sm" onClick={() => onFromChange(null)}>Today</Button>
				<span className="text-sm text-muted-foreground">Each cell shows how many are still free.</span>
			</div>

			{isLoading ? (
				<Skeleton className="h-48 w-full" />
			) : isError || !grid ? (
				<p className="text-sm text-destructive">Failed to load availability.</p>
			) : grid.units.length === 0 ? (
				<p className="text-sm text-muted-foreground">No rental items yet. Add one under Items to start booking.</p>
			) : (
				<div className="overflow-x-auto rounded-md border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="sticky left-0 min-w-[160px] bg-background">Item</TableHead>
								{grid.dates.map((date) => (
									<TableHead key={date} className="text-center whitespace-nowrap">
										<span className="block text-xs">{dayjs(date).format('ddd')}</span>
										<span className="block">{dayjs(date).format('D MMM')}</span>
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{grid.units.map((unit) => (
								<TableRow key={unit.id}>
									<TableCell className="sticky left-0 bg-background">
										<span className="block text-sm font-medium">{unit.name}</span>
										<span className="block text-xs text-muted-foreground">{unit.quantity} in stock</span>
									</TableCell>
									{unit.free.map((free, index) => {
										const date = grid.dates[index];
										const tone = cn(
											'h-9 w-full min-w-9 rounded-md text-sm tabular-nums',
											free <= 0
												? 'bg-destructive/10 text-destructive'
												: free < unit.quantity
													? 'bg-warning/10 text-warning'
													: 'bg-success/10 text-success',
										);
										return (
											<TableCell key={date} className="p-1 text-center">
												{onBook && free > 0 ? (
													<Button variant={null} size={null}
														type="button"
														className={cn(tone, 'cursor-pointer hover:opacity-70')}
														onClick={() => onBook({ unit_id: unit.id, start_date: date })}
														aria-label={`Book ${unit.name} from ${date}, ${free} free`}
													>
														{free}
													</Button>
												) : (
													<span className={cn(tone, 'flex items-center justify-center')}>{Math.max(free, 0)}</span>
												)}
											</TableCell>
										);
									})}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
		</div>
	);
}
