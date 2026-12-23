'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { MediaField } from '@/components/media-field';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/ui/phone-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { createCompanySchema, LEGAL_FORM_LABELS, LEGAL_FORMS, type TCompany } from '@/modules/company/contracts';
import { NUMBERED_DOCUMENTS } from '@/modules/company/numbering';
import { useCompanies, useSaveCompany } from '@/modules/company/ui/hooks/use-company';

const NONE = 'none';
const TAXABLE = { inherit: 'inherit', yes: 'yes', no: 'no' } as const;

const toTaxable = (value: boolean | null | undefined) => (value == null ? TAXABLE.inherit : value ? TAXABLE.yes : TAXABLE.no);
const fromTaxable = (value: string) => (value === TAXABLE.inherit ? null : value === TAXABLE.yes);

/** Mounted only while open, so it starts from the record each time. `null` creates one */
export function CompanyFormModal({ record, onClose }: { record: TCompany | null; onClose: () => void }) {
	const [values, setValues] = useState({
		parent_id: record?.parent_id ?? NONE,
		code: record?.code ?? '',
		name: record?.name ?? '',
		legal_name: record?.legal_name ?? '',
		legal_form: record?.legal_form ?? NONE,
		tax_id: record?.tax_id ?? '',
		is_taxable: toTaxable(record?.is_taxable),
		address: record?.address ?? '',
		phone: record?.phone ?? '',
		email: record?.email ?? '',
		logo_url: record?.logo_url ?? '',
		currency: record?.currency ?? '',
		timezone: record?.timezone ?? '',
		is_active: record?.is_active ?? true,
	});
	const [formats, setFormats] = useState<Record<string, string>>(() => record?.number_formats ?? {});
	const [error, setError] = useState('');
	const save = useSaveCompany();
	// A company cannot be its own parent; the server also refuses its branches
	const parents = (useCompanies({ limit: 100 }).data?.data ?? []).filter((company) => company.id !== record?.id);
	const parent = parents.find((company) => company.id === values.parent_id);

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();

		const parsed = createCompanySchema.safeParse({
			...values,
			parent_id: values.parent_id === NONE ? null : values.parent_id,
			legal_form: values.legal_form === NONE ? null : values.legal_form,
			is_taxable: fromTaxable(values.is_taxable),
			number_formats: formats,
		});
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		try {
			await save.mutateAsync({ id: record?.id, data: parsed.data });
			toast.success(record ? 'Company updated' : 'Company created');
			onClose();
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	const busy = save.isPending;
	// A branch may leave these empty to use its parent's
	const inheritedTaxId = parent?.effective.tax_id ?? '';

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>{record ? 'Edit Company' : 'Create Company'}</DialogTitle>
					<DialogDescription>{record ? 'Update the details.' : 'Add a company, or a branch of one.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate className="grid gap-4">
					<div className="grid gap-2">
						<Label>Branch of</Label>
						<Select value={values.parent_id} onValueChange={(value) => setField('parent_id', value)} disabled={busy}>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={NONE}>None, this is a company</SelectItem>
								{parents.map((company) => (
									<SelectItem key={company.id} value={company.id}>
										{company.code} · {company.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<MediaField label="Logo" folder="uploads" value={values.logo_url} onChange={(address) => setField('logo_url', address)} disabled={busy} compact />
					<div className="grid gap-4 sm:grid-cols-[140px_1fr]">
						<div className="grid gap-2">
							<Label htmlFor="code">Code</Label>
							<Input id="code" value={values.code} onChange={(e) => setField('code', e.target.value)} disabled={busy} placeholder="HQ" />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="name">Name</Label>
							<Input id="name" value={values.name} onChange={(e) => setField('name', e.target.value)} disabled={busy} />
						</div>
					</div>
					<div className="grid gap-4 sm:grid-cols-[1fr_160px]">
						<div className="grid gap-2">
							<Label htmlFor="legal_name">Legal name</Label>
							<Input id="legal_name" value={values.legal_name} onChange={(e) => setField('legal_name', e.target.value)} disabled={busy} placeholder="PT Example Indonesia" />
						</div>
						<div className="grid gap-2">
							<Label>Legal form</Label>
							<Select value={values.legal_form} onValueChange={(value) => setField('legal_form', value)} disabled={busy}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value={NONE}>-</SelectItem>
									{LEGAL_FORMS.map((form) => (
										<SelectItem key={form} value={form}>
											{LEGAL_FORM_LABELS[form]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="grid gap-2">
							<Label htmlFor="tax_id">Tax ID (NPWP)</Label>
							<Input id="tax_id" value={values.tax_id} onChange={(e) => setField('tax_id', e.target.value)} disabled={busy} placeholder={inheritedTaxId} />
						</div>
						<div className="grid gap-2">
							<Label>VAT registered (PKP)</Label>
							<Select value={values.is_taxable} onValueChange={(value) => setField('is_taxable', value as typeof values.is_taxable)} disabled={busy}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value={TAXABLE.inherit}>{parent ? `Same as ${parent.name}` : 'No'}</SelectItem>
									<SelectItem value={TAXABLE.yes}>Yes</SelectItem>
									<SelectItem value={TAXABLE.no}>No</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="grid gap-2">
							<Label htmlFor="currency">Currency</Label>
							<Input id="currency" value={values.currency} onChange={(e) => setField('currency', e.target.value)} disabled={busy} maxLength={3} placeholder={parent ? parent.effective.currency : 'IDR'} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="timezone">Timezone</Label>
							<Input id="timezone" value={values.timezone} onChange={(e) => setField('timezone', e.target.value)} disabled={busy} placeholder={parent ? parent.effective.timezone : 'Asia/Jakarta'} />
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="address">Address</Label>
						<Textarea id="address" rows={3} value={values.address} onChange={(e) => setField('address', e.target.value)} disabled={busy} />
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="grid gap-2">
							<Label>Phone</Label>
							<PhoneInput value={values.phone} onChange={(phone) => setField('phone', phone)} disabled={busy} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="email">Email</Label>
							<Input id="email" type="email" value={values.email} onChange={(e) => setField('email', e.target.value)} disabled={busy} />
						</div>
					</div>
					<div className="grid gap-2">
						<Label>Document numbers</Label>
						<p className="text-muted-foreground text-xs">
							Use {'{KODE}'} for the company code, {'{YYYY}'} {'{YY}'} {'{MM}'} for the date, and one counter such as {'{0000}'}. The counter starts again each month or year, as the format says.
						</p>
						<div className="grid gap-3 sm:grid-cols-2">
							{NUMBERED_DOCUMENTS.map((doc) => (
								<div key={doc.type} className="grid gap-1.5">
									<Label htmlFor={`number_${doc.type}`} className="text-muted-foreground text-xs font-normal">
										{doc.label}
									</Label>
									<Input
										id={`number_${doc.type}`}
										value={formats[doc.type] ?? ''}
										onChange={(e) => { setFormats((prev) => ({ ...prev, [doc.type]: e.target.value })); setError(''); }}
										disabled={busy}
										maxLength={40}
										placeholder={parent?.number_formats?.[doc.type] ?? doc.defaultFormat}
									/>
								</div>
							))}
						</div>
					</div>
					<div className="flex items-center justify-between">
						<Label htmlFor="is_active">Active</Label>
						<Switch id="is_active" checked={values.is_active} onCheckedChange={(checked) => setField('is_active', checked)} disabled={busy} />
					</div>
					{error && <p className="text-destructive text-sm">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={busy}>
							Cancel
						</Button>
						<Button type="submit" disabled={busy}>
							{busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
							{record ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
