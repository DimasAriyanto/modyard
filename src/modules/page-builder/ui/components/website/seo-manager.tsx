'use client';

import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { SharingForm } from '@/features/setting/components/website';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { saveSeoSchema, type TSeoEntry, type TSeoFields, type TSeoTargetType } from '@/modules/page-builder/site-contracts';
import * as siteApi from '@/modules/page-builder/ui/apis/site.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useSeoEntries, useSeoTargets } from '@/modules/page-builder/ui/hooks/use-site';
import { DeleteDialog, LocaleField } from '../shared';

const TYPE_LABELS: Record<TSeoTargetType, string> = { global: 'Whole website', page: 'Page', post: 'Post' };

const indexing = (entry: Pick<TSeoFields, 'indexable' | 'followable'>) =>
	`${entry.indexable ? 'Index' : 'Noindex'}, ${entry.followable ? 'Follow' : 'Nofollow'}`;

const TEXT_FIELDS = [
	{ key: 'meta_title', label: 'Meta title', max: 70, hint: 'Shown as the title in search results.' },
	{ key: 'meta_description', label: 'Meta description', max: 200, long: true },
	{ key: 'keywords', label: 'Keywords', max: 300, hint: 'Separated by commas.' },
	{ key: 'canonical_url', label: 'Canonical address', max: 2000, hint: 'Only when this content also lives elsewhere.' },
	{ key: 'og_title', label: 'Share title (Open Graph)', max: 100 },
	{ key: 'og_description', label: 'Share description (Open Graph)', max: 200, long: true },
	{ key: 'twitter_title', label: 'X / Twitter title', max: 100 },
	{ key: 'twitter_description', label: 'X / Twitter description', max: 200, long: true },
] as const;

const toValues = (entry: TSeoEntry | null) => ({
	locale: (entry?.locale ?? DEFAULT_CONTENT_LOCALE) as TContentLocale,
	target_type: entry?.target_type ?? ('global' as TSeoTargetType),
	target_id: entry?.target_id ?? null,
	meta_title: entry?.meta_title ?? '',
	meta_description: entry?.meta_description ?? '',
	keywords: entry?.keywords ?? '',
	canonical_url: entry?.canonical_url ?? '',
	og_title: entry?.og_title ?? '',
	og_description: entry?.og_description ?? '',
	twitter_title: entry?.twitter_title ?? '',
	twitter_description: entry?.twitter_description ?? '',
	indexable: entry?.indexable ?? true,
	followable: entry?.followable ?? true,
});

function SeoForm({ entry, entries, onClose }: { entry: TSeoEntry | null; entries: TSeoEntry[]; onClose: () => void }) {
	const [values, setValues] = useState(() => toValues(entry));
	const [error, setError] = useState('');
	const targetType = values.target_type === 'global' ? null : values.target_type;
	const { data } = useSeoTargets(targetType, values.locale);
	const save = useContentMutation('seo', (input: typeof values) => siteApi.saveSeo(input));
	const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	/** Choosing something that has settings already shows those, so saving cannot wipe them unseen */
	const choose = (locale: TContentLocale, target_type: TSeoTargetType, target_id: string | null) => {
		const existing = entries.find((item) => item.locale === locale && item.target_type === target_type && item.target_id === target_id);
		setValues((prev) => (existing ? toValues(existing) : { ...prev, locale, target_type, target_id }));
		setError('');
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const parsed = saveSeoSchema.safeParse(values);
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		save.mutate(values, {
			onSuccess: () => {
				toast.success('SEO settings saved');
				onClose();
			},
			onError: (err) => {
				setError(getErrorMessage(err));
				toastMutationError(err);
			},
		});
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>{entry ? 'Edit SEO settings' : 'Add SEO settings'}</DialogTitle>
					<DialogDescription>Blank fields use the title and description of the content.</DialogDescription>
				</DialogHeader>
				<form onSubmit={submit} noValidate className="grid gap-4">
					<div className="grid gap-4 sm:grid-cols-2">
						<LocaleField value={values.locale} onChange={(locale) => choose(locale, values.target_type, null)} disabled={!!entry} />
						<div className="grid gap-2">
							<Label htmlFor="target_type">Applies to</Label>
							<Select value={values.target_type} onValueChange={(type) => choose(values.locale, type as TSeoTargetType, null)} disabled={!!entry}>
								<SelectTrigger id="target_type">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{(Object.keys(TYPE_LABELS) as TSeoTargetType[]).map((type) => (
										<SelectItem key={type} value={type}>{TYPE_LABELS[type]}</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>
					{targetType && !entry && (
						<div className="grid gap-2">
							<Label htmlFor="target">{TYPE_LABELS[targetType]}</Label>
							<Select value={values.target_id ?? ''} onValueChange={(id) => choose(values.locale, targetType, id)}>
								<SelectTrigger id="target">
									<SelectValue placeholder="Choose" />
								</SelectTrigger>
								<SelectContent>
									{(data?.data ?? []).map((target) => (
										<SelectItem key={target.id} value={target.id}>{`${target.title} (${target.url})`}</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					)}
					{values.target_type === 'global' && (
						<p className="text-muted-foreground bg-muted rounded-md p-3 text-xs">
							For the whole website, the title fields are used for sharing only; each page keeps its own title. Switching off indexing hides every page and post from search engines.
						</p>
					)}
					{TEXT_FIELDS.map((field) => (
						<div key={field.key} className="grid gap-1.5">
							<div className="flex items-baseline justify-between gap-2">
								<Label htmlFor={field.key}>{field.label}</Label>
								{field.key !== 'canonical_url' && <span className="text-muted-foreground text-xs">{values[field.key].length}/{field.max}</span>}
							</div>
							{'long' in field ? (
								<Textarea id={field.key} rows={2} maxLength={field.max} value={values[field.key]} onChange={(e) => set(field.key, e.target.value)} />
							) : (
								<Input id={field.key} maxLength={field.max} value={values[field.key]} onChange={(e) => set(field.key, e.target.value)} />
							)}
							{'hint' in field && <p className="text-muted-foreground text-xs">{field.hint}</p>}
						</div>
					))}
					<div className="flex items-center justify-between gap-4">
						<Label htmlFor="indexable">Allow search engines to list it</Label>
						<Switch id="indexable" checked={values.indexable} onCheckedChange={(checked) => set('indexable', checked)} />
					</div>
					<div className="flex items-center justify-between gap-4">
						<Label htmlFor="followable">Allow search engines to follow its links</Label>
						<Switch id="followable" checked={values.followable} onCheckedChange={(checked) => set('followable', checked)} />
					</div>
					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
						<Button type="submit" disabled={save.isPending}>
							{save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
							Save
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function SeoManager() {
	const canManage = useCan('menu.seo.manage');
	const [editing, setEditing] = useState<TSeoEntry | null | undefined>(undefined);
	const [deleteTarget, setDeleteTarget] = useState<TSeoEntry | null>(null);
	const { data, isLoading, isError } = useSeoEntries();
	const remove = useContentMutation('seo', (id: string) => siteApi.deleteSeo(id));
	const entries = data?.data ?? [];

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: 'SEO' }]}
				title="SEO"
				description="How your website, pages and posts appear in search engines and when shared."
			/>

			{canManage && (
				<div className="mb-3 flex justify-end">
					<Button size="sm" onClick={() => setEditing(null)}>
						<Plus className="mr-2 size-4" />
						Add SEO Settings
					</Button>
				</div>
			)}

			{isLoading ? (
				<Skeleton className="h-48 w-full" />
			) : (
				<div className="rounded-md border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Target</TableHead>
								<TableHead>Type</TableHead>
								<TableHead>Language</TableHead>
								<TableHead>Meta title</TableHead>
								<TableHead>Indexing</TableHead>
								<TableHead className="w-24">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{entries.map((entry) => (
								<TableRow key={entry.id}>
									<TableCell className="font-medium">{entry.target_title}</TableCell>
									<TableCell>{TYPE_LABELS[entry.target_type]}</TableCell>
									<TableCell className="uppercase">{entry.locale}</TableCell>
									<TableCell className="max-w-[220px] truncate">{entry.meta_title || '—'}</TableCell>
									<TableCell>
										<Badge variant={entry.indexable ? 'secondary' : 'outline'}>{indexing(entry)}</Badge>
									</TableCell>
									<TableCell>
										{canManage && (
											<div className="flex gap-1">
												<Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setEditing(entry)} aria-label={`Edit ${entry.target_title}`}>
													<Pencil className="size-4" />
												</Button>
												<Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive" onClick={() => setDeleteTarget(entry)} aria-label={`Delete ${entry.target_title}`}>
													<Trash2 className="size-4" />
												</Button>
											</div>
										)}
									</TableCell>
								</TableRow>
							))}
							{entries.length === 0 && (
								<TableRow>
									<TableCell colSpan={6} className="text-muted-foreground h-24 text-center">
										{isError ? 'The SEO settings could not be loaded.' : 'Nothing set yet. Pages and posts use their own title and description.'}
									</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				</div>
			)}

			{editing !== undefined && <SeoForm entry={editing} entries={entries} onClose={() => setEditing(undefined)} />}

			<DeleteDialog
				title="Delete SEO settings"
				target={deleteTarget?.target_title ?? null}
				description="the content keeps its own title and description."
				busy={remove.isPending}
				onClose={() => setDeleteTarget(null)}
				onConfirm={() =>
					deleteTarget &&
					remove.mutate(deleteTarget.id, {
						onSuccess: () => {
							toast.success('SEO settings deleted');
							setDeleteTarget(null);
						},
						onError: toastMutationError,
					})
				}
			/>

			<section className="mt-8">
				<h2 className="mb-2 text-sm font-semibold">Link previews and analytics</h2>
				<SharingForm />
			</section>
		</>
	);
}
