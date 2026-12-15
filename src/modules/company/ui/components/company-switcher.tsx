'use client';

import { Building2, ChevronsUpDown } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toastMutationError } from '@/libs/toast';
import * as api from '@/modules/company/ui/apis/company.api';
import { useMyCompanies } from '@/modules/company/ui/hooks/use-company';

/**
 * Chooses the companies to work in. Several can be on at once to see their data together; the first one
 * that was chosen is the main company, where new records go. Hidden while there is nothing to choose.
 */
export function CompanySwitcher() {
	const queryClient = useQueryClient();
	const { data } = useMyCompanies();
	const access = data?.data ?? [];
	const active = access.filter((entry) => entry.active);

	if (access.length < 2) return null;

	const choose = async (ids: string[]) => {
		try {
			await api.setActiveCompanies(ids);
			// Everything on screen may belong to another company now
			await queryClient.invalidateQueries();
		} catch (err) {
			toastMutationError(err);
		}
	};

	const toggle = (id: string, checked: boolean) => {
		const ids = active.map((entry) => entry.company.id);
		if (checked) return choose([...ids, id]);
		if (ids.length === 1) return toast.info('Keep at least one company selected');

		return choose(ids.filter((current) => current !== id));
	};

	const main = active[0]?.company;
	const label = active.length > 1 ? `${main?.code} +${active.length - 1}` : (main?.name ?? 'Company');

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="outline" size="sm" className="max-w-56 gap-2" aria-label="Switch company">
					<Building2 className="size-4 shrink-0" />
					<span className="truncate">{label}</span>
					<ChevronsUpDown className="text-muted-foreground size-3.5 shrink-0" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-64">
				<DropdownMenuLabel>Working in</DropdownMenuLabel>
				<DropdownMenuSeparator />
				{access.map(({ company, active: on }) => (
					<DropdownMenuCheckboxItem key={company.id} checked={on} onCheckedChange={(checked) => toggle(company.id, checked)} onSelect={(event) => event.preventDefault()}>
						<span className="flex min-w-0 flex-col">
							<span className="truncate">{company.name}</span>
							<span className="text-muted-foreground text-xs">{company.parent_name ? `${company.code} · branch of ${company.parent_name}` : company.code}</span>
						</span>
					</DropdownMenuCheckboxItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
