'use client';

import Link from 'next/link';
import { AlarmClock, ReceiptText } from 'lucide-react';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/libs/currency';
import dayjs from '@/libs/dayjs';
import { useInvoiceSummary } from '@/modules/invoice/ui/hooks/use-invoice';

const LIST_URL = '/gundala-admin/d/invoice';

const countOf = (count: number) => `${count} ${count === 1 ? 'invoice' : 'invoices'}`;

function SummaryStat({ kind }: { kind: 'outstanding' | 'overdue' }) {
	const { data, isLoading, isError } = useInvoiceSummary();
	const summary = data?.data;
	const figure = summary?.[kind];
	const excluded = kind === 'outstanding' ? (summary?.other_currency_count ?? 0) : 0;

	return (
		<StatCard
			icon={kind === 'outstanding' ? ReceiptText : AlarmClock}
			label={kind === 'outstanding' ? 'Outstanding' : 'Overdue'}
			value={figure ? formatCurrency(figure.amount, { currency: summary.currency }) : '-'}
			hint={
				isError
					? 'Failed to load'
					: figure && [countOf(figure.count), excluded > 0 && `${excluded} in other currencies not counted`].filter(Boolean).join(' · ')
			}
			href={`${LIST_URL}?status=issued`}
			isLoading={isLoading}
		/>
	);
}

export const OutstandingWidget = () => <SummaryStat kind="outstanding" />;

export const OverdueWidget = () => <SummaryStat kind="overdue" />;

export function OverdueListWidget() {
	const { data, isLoading, isError } = useInvoiceSummary();
	const summary = data?.data;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Overdue Invoices</CardTitle>
			</CardHeader>
			<CardContent>
				{isLoading ? (
					<Skeleton className="h-10 w-full" />
				) : isError || !summary ? (
					<p className="text-sm text-destructive">Failed to load.</p>
				) : summary.overdue_invoices.length === 0 ? (
					<p className="text-sm text-muted-foreground">No overdue invoices.</p>
				) : (
					<div className="divide-y">
						{summary.overdue_invoices.map((invoice) => (
							<Link
								key={invoice.id}
								href={`${LIST_URL}?keywords=${encodeURIComponent(invoice.number ?? '')}`}
								className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 hover:opacity-80"
							>
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">{invoice.number} — {invoice.customer_name}</p>
									<p className="text-xs text-muted-foreground">
										Due {dayjs(invoice.due_date).format('DD MMM YYYY')} ·{' '}
										<span className="text-destructive">{invoice.days_overdue} {invoice.days_overdue === 1 ? 'day' : 'days'} late</span>
									</p>
								</div>
								<span className="text-sm font-medium whitespace-nowrap tabular-nums">
									{formatCurrency(invoice.balance, { currency: summary.currency })}
								</span>
							</Link>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
