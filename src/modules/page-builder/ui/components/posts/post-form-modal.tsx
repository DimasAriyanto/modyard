'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import dayjs from '@/libs/dayjs';
import { slugify } from '@/libs/string';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { CONTENT_STATUSES, createPostSchema, type TContentStatus, type TPage, type TPageEntry, type TCreatePostRequest } from '@/modules/page-builder/contracts';
import { useCategories } from '@/modules/page-builder/ui/hooks/use-content';
import { useCreatePost, useUpdatePost } from '@/modules/page-builder/ui/hooks/use-page';
import { ImageField } from '../editor/fields';
import { LOCALE_LABELS, RedirectField } from '../shared';

interface PostFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	post: TPageEntry | null;
	/** `openEditor` is what the switch of a new post asks for */
	onCreated?: (post: TPage, openEditor: boolean) => void;
}

/** Stored times are UTC without a zone; the input shows and takes local time */
const toLocalInput = (value: string | null) => (value ? dayjs.utc(value).local().format('YYYY-MM-DDTHH:mm') : '');

const toFormValues = (post: TPageEntry | null) => ({
	title: post?.title ?? '',
	slug: post?.slug ?? '',
	category_id: post?.category_id ?? '',
	seo_description: post?.seo_description ?? '',
	cover_url: post?.cover_url ?? '',
	published_at: toLocalInput(post?.published_at ?? null),
	status: (post?.status ?? 'draft') as TContentStatus,
	openEditor: !post,
});

export function PostFormModal({ isOpen, onClose, post, onCreated }: PostFormModalProps) {
	const [values, setValues] = useState(() => toFormValues(post));
	const [error, setError] = useState('');
	const [redirectOld, setRedirectOld] = useState(true);
	const { data: categoryData } = useCategories();
	const categories = categoryData?.data ?? [];

	const createMutation = useCreatePost();
	const updateMutation = useUpdatePost();
	const isLoading = createMutation.isPending || updateMutation.isPending;

	// Reset the form each time the dialog opens
	const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
	if (isOpen !== prevIsOpen) {
		setPrevIsOpen(isOpen);
		if (isOpen) {
			setValues(toFormValues(post));
			setError('');
			setRedirectOld(true);
		}
	}

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();

		// A post speaks the language of its category
		const category = categories.find((item) => item.id === values.category_id);
		// A version in another language can lack a category until that language has one
		const schema = post && !post.category_id && !values.category_id ? createPostSchema.partial({ category_id: true }) : createPostSchema;
		const parsed = schema.safeParse({
			...values,
			category_id: values.category_id || undefined,
			locale: category?.locale ?? post?.locale,
			published_at: values.published_at ? new Date(values.published_at).toISOString() : null,
		});
		if (!parsed.success) {
			const [issue] = parsed.error.issues;
			setError(issue.path[0] === 'category_id' || issue.path[0] === 'locale' ? 'Choose a category' : issue.message);
			return;
		}

		try {
			if (post) {
				const status = values.status === post.status ? undefined : values.status;
				// A cleared date of a published post would hide it, so it is left as it was
				const published_at = parsed.data.published_at ?? (post.status === 'published' ? undefined : null);
				await updateMutation.mutateAsync({ id: post.id, data: { ...parsed.data, published_at, status, create_redirect: redirectOld } });
				toast.success('Post updated');
				onClose();
			} else {
				const { data } = await createMutation.mutateAsync(parsed.data as TCreatePostRequest);
				toast.success('Post created');
				onClose();
				onCreated?.(data, values.openEditor);
			}
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>{post ? 'Post settings' : 'Create post'}</DialogTitle>
					<DialogDescription>
						{post ? 'Change how the post is listed and when it appears.' : 'Fill in the basics, then write the content in the editor.'}
					</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate>
					<div className="grid gap-6 py-4 sm:grid-cols-2">
						<div className="grid content-start gap-4">
							<div className="grid gap-2">
								<Label htmlFor="category">Category</Label>
								<Select value={values.category_id} onValueChange={(id) => setField('category_id', id)} disabled={isLoading}>
									<SelectTrigger id="category">
										<SelectValue placeholder="Choose a category" />
									</SelectTrigger>
									<SelectContent>
										{categories
											.filter((item) => item.is_active || item.id === values.category_id)
											.map((item) => (
												<SelectItem key={item.id} value={item.id}>{`${item.name} (${LOCALE_LABELS[item.locale as 'id' | 'en']})`}</SelectItem>
											))}
									</SelectContent>
								</Select>
								<p className="text-muted-foreground text-xs">
									The post takes the language of its category.{' '}
									{categories.length === 0 && <Link href="/gundala-admin/d/post-categories" className="underline">Add a category first.</Link>}
									{categories.length > 0 && post && !post.category_id && !categories.some((item) => item.locale === post.locale) && (
										<>
											There is no {LOCALE_LABELS[post.locale as 'id' | 'en']} category yet: save without one, or{' '}
											<Link href="/gundala-admin/d/post-categories" className="underline">add it first</Link>.
										</>
									)}
								</p>
							</div>
							<div className="grid gap-2">
								<Label htmlFor="title">Title</Label>
								<Input id="title" value={values.title} onChange={(e) => setField('title', e.target.value)} disabled={isLoading} />
							</div>
							<div className="grid gap-2">
								<Label htmlFor="slug">Address</Label>
								<Input id="slug" placeholder={slugify(values.title) || 'made-from-the-title'} value={values.slug} onChange={(e) => setField('slug', e.target.value)} disabled={isLoading} />
								<p className="text-muted-foreground text-xs">Shown at /posts/{values.slug || slugify(values.title)}</p>
								{!!post && post.status !== 'draft' && !!values.slug && values.slug !== post.slug && <RedirectField checked={redirectOld} onChange={setRedirectOld} disabled={isLoading} />}
							</div>
							<div className="grid gap-2">
								<Label htmlFor="description">Description</Label>
								<Textarea id="description" rows={4} maxLength={180} value={values.seo_description} onChange={(e) => setField('seo_description', e.target.value)} disabled={isLoading} />
								<p className="text-muted-foreground text-xs">{values.seo_description.length}/180 characters</p>
							</div>
						</div>

						<div className="grid content-start gap-4">
							{values.cover_url && (
								// eslint-disable-next-line @next/next/no-img-element -- the file may live on any storage host
								<img src={values.cover_url} alt="" className="aspect-video w-full rounded-md border object-cover" />
							)}
							<ImageField label="Cover image" value={values.cover_url} onChange={(url) => setField('cover_url', url)} />
							{post && (
								<div className="grid gap-2">
									<Label htmlFor="status">Status</Label>
									<Select value={values.status} onValueChange={(status) => setField('status', status as TContentStatus)} disabled={isLoading}>
										<SelectTrigger id="status">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{CONTENT_STATUSES.map((status) => (
												<SelectItem key={status} value={status} className="capitalize">{status}</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							)}
							<div className="grid gap-2">
								<Label htmlFor="published_at">Publish date</Label>
								<Input id="published_at" type="datetime-local" value={values.published_at} onChange={(e) => setField('published_at', e.target.value)} disabled={isLoading} />
								<p className="text-muted-foreground text-xs">Left blank, it is the time of publishing. A later time keeps the post hidden until then.</p>
							</div>
							{!post && (
								<div className="flex items-center justify-between gap-4 rounded-md border p-3">
									<div>
										<Label htmlFor="open_editor">Continue to the editor</Label>
										<p className="text-muted-foreground text-xs">Write the content right after saving.</p>
									</div>
									<Switch id="open_editor" checked={values.openEditor} onCheckedChange={(checked) => setField('openEditor', checked)} />
								</div>
							)}
						</div>
					</div>
					{error && <p className="mb-3 text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>Cancel</Button>
						<Button type="submit" disabled={isLoading}>
							{isLoading && <Loader2 className="mr-1.5 size-4 animate-spin" />}
							{post ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
