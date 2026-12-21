'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CONTENT_LOCALES, DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { RedirectField } from './shared';
import { slugify } from '@/libs/string';
import { createPageSchema, type TPage, type TPageEntry } from '@/modules/page-builder/contracts';
import { buildPageTemplate, findPageTemplate } from '@/modules/page-builder/templates';
import { useAddPageToMenu, useCreatePage, useUpdatePage } from '@/modules/page-builder/ui/hooks/use-page';
import { useAuthContext } from '@/contexts/auth-context';

interface PageFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	page: TPageEntry | null;
	/** A new page starts from this template's sections; `null` starts it blank */
	templateId?: string | null;
	onCreated?: (page: TPage) => void;
}

const LOCALE_LABELS: Record<TContentLocale, string> = { id: 'Indonesia', en: 'English' };

const toFormValues = (page: TPageEntry | null) => ({
	title: page?.title ?? '',
	slug: page?.slug ?? '',
	locale: (page?.locale ?? DEFAULT_CONTENT_LOCALE) as TContentLocale,
	is_home: page?.is_home ?? false,
	seo_description: page?.seo_description ?? '',
});

export function PageFormModal({ isOpen, onClose, page, templateId = null, onCreated }: PageFormModalProps) {
	const [values, setValues] = useState(() => toFormValues(page));
	const [error, setError] = useState('');
	const [addToMenu, setAddToMenu] = useState(false);
	const [redirectOld, setRedirectOld] = useState(true);
	const { role, permissions } = useAuthContext();
	// The menu is another right; without it the choice is not offered
	const canEditMenu = role === 'admin' || (permissions ?? []).includes('menu.navigation.manage');
	const menuMutation = useAddPageToMenu();

	const createMutation = useCreatePage();
	const updateMutation = useUpdatePage();
	const isLoading = createMutation.isPending || updateMutation.isPending;
	// Only what was public has an old address worth keeping
	const addressChanged = !!page && page.status !== 'draft' && !page.is_home && !values.is_home && !!values.slug && values.slug !== page.slug;

	// Reset the form each time the dialog opens
	const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
	if (isOpen !== prevIsOpen) {
		setPrevIsOpen(isOpen);
		if (isOpen) {
			setValues(toFormValues(page));
			setError('');
			setAddToMenu(false);
			setRedirectOld(true);
		}
	}

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();

		const parsed = createPageSchema.safeParse(values);
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			if (page) {
				await updateMutation.mutateAsync({ id: page.id, data: { ...parsed.data, create_redirect: redirectOld } });
				toast.success('Page updated');
				onClose();
			} else {
				const { data } = await createMutation.mutateAsync(templateId ? { ...parsed.data, document: buildPageTemplate(templateId) } : parsed.data);
				toast.success('Page created');
				if (addToMenu && canEditMenu) {
					// The page exists either way: a menu that could not be changed is told apart, not undone
					try {
						await menuMutation.mutateAsync(data.id);
					} catch (menuError) {
						toastMutationError(menuError);
					}
				}
				onClose();
				onCreated?.(data);
			}
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{page ? 'Page Settings' : 'Create Page'}</DialogTitle>
					<DialogDescription>{page ? 'Change the title, address and language.' : templateId ? `Starting from “${findPageTemplate(templateId)?.name ?? 'a template'}”. Name the page, then change its content.` : 'Name the page, then build its content.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate>
					<div className="grid gap-4 py-4">
						<div className="grid gap-2">
							<Label htmlFor="title">Title</Label>
							<Input id="title" value={values.title} onChange={(e) => setField('title', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="slug">Address</Label>
							<Input
								id="slug"
								placeholder={slugify(values.title) || 'made-from-the-title'}
								value={values.slug}
								onChange={(e) => setField('slug', e.target.value)}
								disabled={isLoading}
							/>
							<p className="text-xs text-muted-foreground">{values.is_home ? 'The home page is shown at /' : `Shown at /${values.slug || slugify(values.title)}`}</p>
							{addressChanged && <RedirectField checked={redirectOld} onChange={setRedirectOld} disabled={isLoading} />}
						</div>
						<div className="grid gap-2">
							<Label htmlFor="locale">Language</Label>
							<Select value={values.locale} onValueChange={(locale) => setField('locale', locale as TContentLocale)} disabled={isLoading}>
								<SelectTrigger id="locale">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{CONTENT_LOCALES.map((locale) => (
										<SelectItem key={locale} value={locale}>{LOCALE_LABELS[locale]}</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="seo_description">Search description</Label>
							<Textarea id="seo_description" rows={2} value={values.seo_description} onChange={(e) => setField('seo_description', e.target.value)} disabled={isLoading} />
						</div>
						<div className="flex items-center justify-between gap-4">
							<div>
								<Label htmlFor="is_home">Home page</Label>
								<p className="text-xs text-muted-foreground">Shown at the site&apos;s front door. Replaces the current home of this language.</p>
							</div>
							<Switch id="is_home" checked={values.is_home} onCheckedChange={(checked) => setField('is_home', checked)} disabled={isLoading} />
						</div>
						{!page && canEditMenu && (
							<div className="flex items-center justify-between gap-4">
								<div>
									<Label htmlFor="add_to_menu">Add to the menu</Label>
									<p className="text-xs text-muted-foreground">Puts a link to the page at the end of the header menu. It shows once the page is published.</p>
								</div>
								<Switch id="add_to_menu" checked={addToMenu} onCheckedChange={setAddToMenu} disabled={isLoading} />
							</div>
						)}
						{error && <p className="text-sm text-destructive">{error}</p>}
					</div>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
							Cancel
						</Button>
						<Button type="submit" disabled={isLoading}>
							{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
							{page ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
