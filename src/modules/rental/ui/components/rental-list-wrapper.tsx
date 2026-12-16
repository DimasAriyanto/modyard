'use client';

import { useState } from 'react';
import { parseAsInteger, parseAsStringLiteral, useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { DataTable } from '@/components/data-table';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuthContext } from '@/contexts/auth-context';
import { RENTAL_STATUSES, RENTAL_STATUS_LABELS, type TRental } from '@/modules/rental/contracts';
import { useRentals, useUnits } from '@/modules/rental/ui/hooks/use-rental';
import { useRentalActions } from './rental-actions';
import { createRentalColumns } from './rental-columns';
import { RentalFormModal, type TRentalDefaults } from './rental-form-modal';

const statusParser = parseAsStringLiteral(RENTAL_STATUSES);
const ALL = 'all';

function ListFilters() {
	const [status, setStatus] = useQueryState('status', statusParser);
	const [unitId, setUnitId] = useQueryState('unit');
	const [, setPage] = useQueryState('page', parseAsInteger);
	const units = useUnits().data?.data ?? [];

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Select
				value={status ?? ALL}
				onValueChange={(value) => {
					setStatus(RENTAL_STATUSES.find((candidate) => candidate === value) ?? null);
					setPage(null);
				}}
			>
				<SelectTrigger className="h-8 w-[140px]" aria-label="Filter by status">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={ALL}>All statuses</SelectItem>
					{RENTAL_STATUSES.map((value) => (
						<SelectItem key={value} value={value}>{RENTAL_STATUS_LABELS[value]}</SelectItem>
					))}
				</SelectContent>
			</Select>
			<Select
				value={unitId ?? ALL}
				onValueChange={(value) => {
					setUnitId(value === ALL ? null : value);
					setPage(null);
				}}
			>
				<SelectTrigger className="h-8 w-[180px]" aria-label="Filter by item">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={ALL}>All items</SelectItem>
					{units.map((unit) => (
						<SelectItem key={unit.id} value={unit.id}>{unit.name}</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

export function RentalListWrapper() {
	const [form, setForm] = useState<{ isOpen: boolean; rentalId: string | null; defaults?: TRentalDefaults }>({
		isOpen: false,
		rentalId: null,
	});
	const [keywords] = useQueryState('keywords');
	const [status] = useQueryState('status', statusParser);
	const [unitId] = useQueryState('unit');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.rental.manage');

	const { data, isLoading, isError } = useRentals({
		page,
		limit,
		search: keywords ?? undefined,
		status: status ?? undefined,
		unit_id: unitId ?? undefined,
	});

	const book = (defaults?: TRentalDefaults) => setForm({ isOpen: true, rentalId: null, defaults });
	const { renderActions, dialog } = useRentalActions((rental: TRental) => setForm({ isOpen: true, rentalId: rental.id }));
	const columns = createRentalColumns({ renderActions, page, limit });

	const Actions = () => (
		<Button size="sm" onClick={() => book()}>
			<Plus className="w-4 h-4 mr-2" />
			New Rental
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: 'Orders' }]}
				title="Orders"
				description="Rentals from booking to return."
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				FilterComp={ListFilters}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			<RentalFormModal
				isOpen={form.isOpen}
				rentalId={form.rentalId}
				defaults={form.defaults}
				onClose={() => setForm((current) => ({ ...current, isOpen: false }))}
			/>
			{dialog}
		</>
	);
}
