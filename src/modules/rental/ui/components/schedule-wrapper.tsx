'use client';

import { useState } from 'react';
import { useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useAuthContext } from '@/contexts/auth-context';
import { RentalAvailability } from './rental-availability';
import { RentalFormModal, type TRentalDefaults } from './rental-form-modal';

/** What is free day by day; a free day can be booked from here */
export function ScheduleWrapper() {
	const [form, setForm] = useState<{ isOpen: boolean; defaults?: TRentalDefaults }>({ isOpen: false });
	const [from, setFrom] = useQueryState('from');

	const { role, permissions } = useAuthContext();
	const canManage = role === 'admin' || (permissions ?? []).includes('menu.rental.manage');
	const book = (defaults?: TRentalDefaults) => setForm({ isOpen: true, defaults });

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: 'Schedule' }]}
				title="Schedule"
				description="How many of each item are free, day by day."
			/>

			{canManage && (
				<div className="flex justify-end">
					<Button size="sm" onClick={() => book()}>
						<Plus className="w-4 h-4 mr-2" />
						New Rental
					</Button>
				</div>
			)}
			<RentalAvailability from={from} onFromChange={setFrom} onBook={canManage ? book : undefined} />

			<RentalFormModal isOpen={form.isOpen} rentalId={null} defaults={form.defaults} onClose={() => setForm((current) => ({ ...current, isOpen: false }))} />
		</>
	);
}
