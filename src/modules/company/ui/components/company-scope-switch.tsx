'use client';

import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useMyCompanies } from '@/modules/company/ui/hooks/use-company';

interface CompanyScopeSwitchProps {
	/** The company that owns the record; empty means it is shared by every company */
	value: string | null | undefined;
	onChange: (companyId: string | null) => void;
	disabled?: boolean;
}

/**
 * For master data (contacts, products, units...): keep the record for the company being worked in,
 * or leave it shared. Hidden while the user has only one company, since there is nothing to choose.
 */
export function CompanyScopeSwitch({ value, onChange, disabled }: CompanyScopeSwitchProps) {
	const { data } = useMyCompanies();
	const access = data?.data ?? [];
	if (access.length < 2) return null;

	const main = access.find((entry) => entry.active)?.company ?? access[0].company;
	const owner = value ? access.find((entry) => entry.company.id === value)?.company : undefined;
	const name = value ? (owner?.name ?? 'another company') : main.name;

	return (
		<div className="flex items-center justify-between gap-4">
			<div className="grid gap-0.5">
				<Label htmlFor="company_scope">Only for {name}</Label>
				<p className="text-xs text-muted-foreground">{value ? 'Other companies cannot see or use this.' : 'Off: shared with every company.'}</p>
			</div>
			<Switch id="company_scope" checked={!!value} onCheckedChange={(checked) => onChange(checked ? main.id : null)} disabled={disabled} />
		</div>
	);
}
