'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { toastMutationError } from '@/libs/toast';
import type { TSitePackagePlan } from '@/modules/page-builder/site-contracts';
import { useApplySitePackage, useSitePackages } from '@/modules/page-builder/ui/hooks/use-page';
import { LocaleField } from './shared';

/** What choosing a package would do, in words: new things first, then what is left alone */
function Plan({ plan }: { plan: TSitePackagePlan }) {
	const menu = { create: `Made, with ${plan.menu.items} pages`, extend: `${plan.menu.items} pages added at the end`, none: 'Nothing to add' }[plan.menu.action];

	return (
		<div className="grid gap-3 rounded-md border p-3 text-sm">
			<p className="text-muted-foreground text-xs">Pages are made as drafts. Nothing is published, and what is there already is left alone.</p>
			<ul className="grid gap-1.5">
				{plan.pages.map((page) => (
					<li key={page.slug} className="flex items-center justify-between gap-2">
						<span className="min-w-0 truncate">
							{page.title} <span className="text-muted-foreground text-xs">/{page.slug}</span>
						</span>
						{page.action === 'create' ? <Badge variant="success">New</Badge> : <Badge variant="secondary">Already there</Badge>}
					</li>
				))}
			</ul>
			<div className="grid gap-1.5 border-t pt-3">
				{plan.form && (
					<div className="flex items-center justify-between gap-2">
						<span>Form “{plan.form.name}”</span>
						{plan.form.action === 'create' ? <Badge variant="success">New</Badge> : <Badge variant="secondary">Already there</Badge>}
					</div>
				)}
				<div className="flex items-center justify-between gap-2">
					<span>Header menu</span>
					<span className="text-muted-foreground text-xs">{menu}</span>
				</div>
			</div>
		</div>
	);
}

type TProps = { open: boolean; onClose: () => void };

/** Starts a whole site: pages, a form and a header menu, for a kind of business */
export function SitePackageDialog({ open, onClose }: TProps) {
	const [locale, setLocale] = useState<TContentLocale>(DEFAULT_CONTENT_LOCALE);
	const [chosen, setChosen] = useState('');
	const { data, isLoading, isError } = useSitePackages(locale, open);
	const apply = useApplySitePackage();

	const packages = data?.data ?? [];
	const plan = packages.find((item) => item.id === chosen) ?? packages[0];
	const nothingToDo = !!plan && plan.pages.every((page) => page.action === 'skip') && plan.menu.action === 'none' && (!plan.form || plan.form.action === 'reuse');

	const run = async () => {
		if (!plan) return;

		try {
			const { data: result } = await apply.mutateAsync({ package: plan.id, locale });
			toast.success('Site package applied', { description: `${result.created_pages.length} pages made as drafts, ${result.menu_items_added} added to the menu.` });
			onClose();
		} catch (error) {
			toastMutationError(error);
		}
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>Start from a site package</DialogTitle>
					<DialogDescription>Makes the pages, a form and a header menu that a kind of site usually needs. Every word and picture can be changed afterwards.</DialogDescription>
				</DialogHeader>

				<div className="grid gap-4">
					<LocaleField value={locale} onChange={setLocale} disabled={apply.isPending} />

					{isLoading ? (
						<p className="text-muted-foreground flex items-center gap-2 text-sm">
							<Loader2 className="size-4 animate-spin" />
							Loading packages…
						</p>
					) : isError ? (
						<p className="text-destructive text-sm">The packages could not be loaded.</p>
					) : (
						<>
							<RadioGroup value={plan?.id ?? ''} onValueChange={setChosen} aria-label="Site package" className="gap-2">
								{packages.map((item) => (
									<Label key={item.id} htmlFor={`package-${item.id}`} className="hover:bg-accent has-[[data-state=checked]]:border-primary flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal">
										<RadioGroupItem id={`package-${item.id}`} value={item.id} className="mt-0.5" />
										<span className="grid gap-0.5">
											<span className="font-medium">{item.name}</span>
											<span className="text-muted-foreground text-xs">{item.description}</span>
										</span>
									</Label>
								))}
							</RadioGroup>
							{plan && <Plan plan={plan} />}
						</>
					)}
				</div>

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose} disabled={apply.isPending}>
						Cancel
					</Button>
					<Button type="button" onClick={run} disabled={!plan || nothingToDo || apply.isPending}>
						{apply.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
						{nothingToDo ? 'Already in place' : 'Apply package'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
