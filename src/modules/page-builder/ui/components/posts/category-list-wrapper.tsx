'use client';

import { Fragment, useState } from 'react';
import { Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { CONTENT_LOCALES, DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { slugify } from '@/libs/string';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { cn } from '@/libs/utils';
import { createCategorySchema, type TCategory } from '@/modules/page-builder/contracts';
import * as contentApi from '@/modules/page-builder/ui/apis/content.api';
import { useCan, useCategories, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { DeleteDialog, LOCALE_LABELS, LocaleField } from '../shared';

const NONE = 'none';

/** One category with every language of it */
type TCategoryGroup = {
	id: string;
	/** The version in the default language, else the first one */
	main: TCategory;
	versions: TCategory[];
};

function toGroups(categories: TCategory[]): TCategoryGroup[] {
	const byGroup = new Map<string, TCategory[]>();
	for (const item of categories) byGroup.set(item.translation_group, [...(byGroup.get(item.translation_group) ?? []), item]);

	return [...byGroup]
		.map(([id, items]) => {
			const versions = CONTENT_LOCALES.flatMap((locale) => items.find((item) => item.locale === locale) ?? []);

			return { id, versions, main: versions.find((item) => item.locale === DEFAULT_CONTENT_LOCALE) ?? versions[0] };
		})
		.sort((a, b) => a.main.name.localeCompare(b.main.name));
}

/** Children follow their parent, indented one step further */
function asTree(groups: TCategoryGroup[], categories: TCategory[]) {
	const groupOf = new Map(categories.map((item) => [item.id, item.translation_group]));
	const ids = new Set(groups.map((group) => group.id));
	const rows: (TCategoryGroup & { depth: number })[] = [];
	const add = (parent: string | null, depth: number) => {
		for (const group of groups) {
			// A child whose parent is filtered out is listed at the top
			const parentGroup = group.main.parent_id ? groupOf.get(group.main.parent_id) : undefined;
			if ((parentGroup && ids.has(parentGroup) ? parentGroup : null) !== parent) continue;
			rows.push({ ...group, depth });
			add(group.id, depth + 1);
		}
	};
	add(null, 0);

	return rows;
}

/** What the form works on: a category, a new one, or a new language of one */
type TEditing = { category: TCategory } | { source?: TCategory; locale?: TContentLocale };

function CategoryForm({ editing, categories, onClose }: { editing: TEditing; categories: TCategory[]; onClose: () => void }) {
	const category = 'category' in editing ? editing.category : null;
	const source = 'category' in editing ? undefined : editing.source;
	const locale = (category?.locale ?? ('category' in editing ? undefined : editing.locale) ?? DEFAULT_CONTENT_LOCALE) as TContentLocale;
	const [values, setValues] = useState(() => {
		const from = category ?? source;
		// The parent in the language of this version, if it was translated
		const parent = categories.find((item) => item.id === source?.parent_id);
		const parentVersion = categories.find((item) => item.translation_group === parent?.translation_group && item.locale === locale);

		return {
			name: from?.name ?? '',
			// A translated name makes its own address
			slug: category?.slug ?? '',
			locale,
			parent_id: category ? category.parent_id : (parentVersion?.id ?? null),
			description: from?.description ?? '',
			is_active: from?.is_active ?? true,
		};
	});
	const [error, setError] = useState('');
	const save = useContentMutation('post-categories', (data: typeof values) =>
		category ? contentApi.updateCategory(category.id, data) : contentApi.createCategory({ ...data, translation_of: source?.id }),
	);
	const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const parsed = createCategorySchema.safeParse(values);
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		save.mutate(values, {
			onSuccess: () => {
				toast.success(category ? 'Category updated' : 'Category created');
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
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" {...(!source && { 'aria-describedby': undefined })}>
				<DialogHeader>
					<DialogTitle>{category ? 'Edit category' : source ? `Add the ${LOCALE_LABELS[locale]} version` : 'Create category'}</DialogTitle>
					{source && <DialogDescription>Translate “{source.name}”. Posts already translated get this category by themselves.</DialogDescription>}
				</DialogHeader>
				<form onSubmit={submit} noValidate className="grid gap-4">
					{!source && <LocaleField value={values.locale} onChange={(next) => setValues((prev) => ({ ...prev, locale: next, parent_id: null }))} />}
					<div className="grid gap-2">
						<Label htmlFor="parent">Parent</Label>
						<Select value={values.parent_id ?? NONE} onValueChange={(id) => set('parent_id', id === NONE ? null : id)}>
							<SelectTrigger id="parent">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={NONE}>None</SelectItem>
								{categories
									.filter((item) => item.locale === values.locale && item.id !== category?.id)
									.map((item) => (
										<SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
									))}
							</SelectContent>
						</Select>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="name">Name</Label>
						<Input id="name" value={values.name} onChange={(e) => set('name', e.target.value)} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="slug">Address</Label>
						<Input id="slug" value={values.slug} placeholder={slugify(values.name) || 'made-from-the-name'} onChange={(e) => set('slug', e.target.value)} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="description">Description</Label>
						<Textarea id="description" rows={3} value={values.description} onChange={(e) => set('description', e.target.value)} />
					</div>
					<div className="flex items-center justify-between gap-4">
						<div>
							<Label htmlFor="is_active">Active</Label>
							<p className="text-muted-foreground text-xs">An inactive category is not offered for new posts.</p>
						</div>
						<Switch id="is_active" checked={values.is_active} onCheckedChange={(checked) => set('is_active', checked)} />
					</div>
					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
						<Button type="submit" disabled={save.isPending}>
							{save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
							{category ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function CategoryListWrapper() {
	const canManage = useCan('menu.post.manage');
	const [search, setSearch] = useState('');
	const [editing, setEditing] = useState<TEditing | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<TCategory | null>(null);
	const { data, isLoading, isError } = useCategories();
	const remove = useContentMutation('post-categories', (id: string) => contentApi.deleteCategory(id));

	const all = data?.data ?? [];
	const keyword = search.trim().toLowerCase();
	const matches = (item: TCategory) => `${item.name} ${item.slug}`.toLowerCase().includes(keyword);
	const rows = asTree(toGroups(all).filter((group) => !keyword || group.versions.some(matches)), all);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: 'Categories' }]}
				title="Categories"
				description="Group your posts, with subcategories. Each category can be written in every language."
			/>

			<div className="mb-3 flex flex-wrap items-center gap-2">
				<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories" aria-label="Search categories" className="max-w-xs" />
				{canManage && (
					<Button size="sm" className="ml-auto" onClick={() => setEditing({})}>
						<Plus className="mr-2 size-4" />
						Add Category
					</Button>
				)}
			</div>

			{isLoading ? (
				<Skeleton className="h-48 w-full" />
			) : (
				<div className="rounded-md border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Category</TableHead>
								<TableHead>Languages</TableHead>
								<TableHead>Posts</TableHead>
								<TableHead>Status</TableHead>
								<TableHead className="w-24">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map(({ main: item, versions, depth }) => (
								<TableRow key={item.translation_group}>
									<TableCell>
										<div style={{ paddingLeft: depth * 20 }}>
											<p className="font-medium">{item.name}</p>
											<p className="text-muted-foreground text-xs">{item.slug}</p>
										</div>
									</TableCell>
									<TableCell>
										<div className="flex items-center gap-1.5">
											{CONTENT_LOCALES.map((locale) => {
												const version = versions.find((entry) => entry.locale === locale);
												if (!version && !canManage) return null;

												const label = version ? `${LOCALE_LABELS[locale]}: ${version.name}` : `Create the ${LOCALE_LABELS[locale]} version`;

												return (
													<Button variant={null} size={null}
														key={locale}
														type="button"
														disabled={!canManage}
														title={label}
														aria-label={version ? `Edit ${label}` : label}
														onClick={() => setEditing(version ? { category: version } : { source: item, locale })}
														className={cn('inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold uppercase', canManage && 'hover:bg-accent', !version && 'text-muted-foreground border-dashed')}
													>
														{locale}
														{version ? <span className={cn('size-1.5 rounded-full', version.is_active ? 'bg-success' : 'bg-muted-foreground')} /> : <Plus className="size-3" />}
													</Button>
												);
											})}
										</div>
									</TableCell>
									<TableCell>{Math.max(...versions.map((entry) => entry.post_count))}</TableCell>
									<TableCell>
										<Badge variant={item.is_active ? 'secondary' : 'outline'}>{item.is_active ? 'Active' : 'Inactive'}</Badge>
									</TableCell>
									<TableCell>
										{canManage && (
											<DropdownMenu>
												<DropdownMenuTrigger asChild>
													<Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`Actions for ${item.name}`} title="Actions">
														<MoreHorizontal className="size-4" />
													</Button>
												</DropdownMenuTrigger>
												<DropdownMenuContent align="end" className="w-44">
													{versions.map((version, index) => (
														<Fragment key={version.id}>
															{index > 0 && <DropdownMenuSeparator />}
															<DropdownMenuLabel className="text-muted-foreground text-xs">{LOCALE_LABELS[version.locale as TContentLocale]}</DropdownMenuLabel>
															<DropdownMenuItem onSelect={() => setEditing({ category: version })}>
																<Pencil />
																Edit
															</DropdownMenuItem>
															<DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(version)}>
																<Trash2 />
																Delete
															</DropdownMenuItem>
														</Fragment>
													))}
												</DropdownMenuContent>
											</DropdownMenu>
										)}
									</TableCell>
								</TableRow>
							))}
							{rows.length === 0 && (
								<TableRow>
									<TableCell colSpan={5} className="text-muted-foreground h-24 text-center">
										{isError ? 'The categories could not be loaded.' : 'No categories yet.'}
									</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				</div>
			)}

			{editing && <CategoryForm editing={editing} categories={all} onClose={() => setEditing(null)} />}

			<DeleteDialog
				title="Delete category"
				target={deleteTarget ? `${deleteTarget.name} (${LOCALE_LABELS[deleteTarget.locale as TContentLocale]})` : null}
				description="its posts and subcategories stay, without this category."
				busy={remove.isPending}
				onClose={() => setDeleteTarget(null)}
				onConfirm={() =>
					deleteTarget &&
					remove.mutate(deleteTarget.id, {
						onSuccess: () => {
							toast.success('Category deleted');
							setDeleteTarget(null);
						},
						onError: toastMutationError,
					})
				}
			/>
		</>
	);
}
