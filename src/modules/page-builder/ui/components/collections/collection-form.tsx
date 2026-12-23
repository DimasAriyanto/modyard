'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Images, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_CONTENT_LOCALE, type TContentLocale } from '@/contracts';
import { slugify } from '@/libs/string';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { CONTENT_STATUSES, createCollectionSchema, type TCollectionEntry, type TCollectionItem, type TContentStatus } from '@/modules/page-builder/contracts';
import * as contentApi from '@/modules/page-builder/ui/apis/content.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { MediaPicker } from '@/components/media-picker';
import { mediaAddress } from '@/contracts/media';
import { LOCALE_LABELS, LocaleField } from '../shared';

interface CollectionFormProps {
	kind: contentApi.TCollectionKind;
	/** `null` creates one */
	collection: TCollectionEntry | null;
	/** A new collection that is another language of this one, starting as its copy */
	translation?: { source: TCollectionEntry; locale: TContentLocale };
	onClose: () => void;
}

export function CollectionForm({ kind, collection, translation, onClose }: CollectionFormProps) {
	const isAlbum = kind === 'albums';
	const noun = isAlbum ? 'album' : 'download collection';
	const hasLibrary = useCan('menu.media.view');
	const source = translation?.source;
	const [values, setValues] = useState(() => {
		const from = collection ?? source;

		return {
			title: from?.title ?? '',
			// A translated title makes its own address
			slug: collection?.slug ?? '',
			locale: (collection?.locale ?? translation?.locale ?? DEFAULT_CONTENT_LOCALE) as TContentLocale,
			// A copy stays a draft until it is translated
			status: (collection?.status ?? 'draft') as TContentStatus,
			subtitle: from?.subtitle ?? '',
			description: from?.description ?? '',
			activity_date: from?.activity_date ?? '',
			location: from?.location ?? '',
			items: from?.items ?? ([] as TCollectionItem[]),
		};
	});
	const [error, setError] = useState('');
	const save = useContentMutation('collections', (data: typeof values) =>
		collection ? contentApi.updateCollection(kind, collection.id, data) : contentApi.createCollection(kind, { ...data, translation_of: source?.id }),
	);

	const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};
	const setItem = (index: number, change: Partial<TCollectionItem>) =>
		set('items', values.items.map((item, i) => (i === index ? { ...item, ...change } : item)));
	const move = (index: number, offset: -1 | 1) => {
		const next = [...values.items];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		set('items', next);
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const parsed = createCollectionSchema.safeParse(values);
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		save.mutate(values, {
			onSuccess: () => {
				toast.success(`The ${noun} was saved`);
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
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>{collection ? `Edit ${noun}` : translation ? `Add the ${LOCALE_LABELS[translation.locale]} version` : `Create ${noun}`}</DialogTitle>
					<DialogDescription>
						{source ? `A copy of “${source.title}” to translate.` : isAlbum ? 'Pictures from an activity, taken from the media library.' : 'Documents visitors can download.'}
					</DialogDescription>
				</DialogHeader>
				<form onSubmit={submit} noValidate className="grid gap-4">
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="grid gap-2">
							<Label htmlFor="title">Title</Label>
							<Input id="title" value={values.title} onChange={(e) => set('title', e.target.value)} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="slug">Address</Label>
							<Input id="slug" value={values.slug} placeholder={slugify(values.title) || 'made-from-the-title'} onChange={(e) => set('slug', e.target.value)} />
						</div>
						{!translation && <LocaleField value={values.locale} onChange={(locale) => set('locale', locale)} />}
						<div className="grid gap-2">
							<Label htmlFor="status">Status</Label>
							<Select value={values.status} onValueChange={(status) => set('status', status as TContentStatus)}>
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
						{isAlbum && (
							<>
								<div className="grid gap-2">
									<Label htmlFor="activity_date">Activity date</Label>
									<Input id="activity_date" type="date" value={values.activity_date} onChange={(e) => set('activity_date', e.target.value)} />
								</div>
								<div className="grid gap-2">
									<Label htmlFor="location">Location</Label>
									<Input id="location" value={values.location} onChange={(e) => set('location', e.target.value)} />
								</div>
							</>
						)}
					</div>
					<div className="grid gap-2">
						<Label htmlFor="subtitle">Subtitle</Label>
						<Input id="subtitle" value={values.subtitle} onChange={(e) => set('subtitle', e.target.value)} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="description">Description</Label>
						<Textarea id="description" rows={3} value={values.description} onChange={(e) => set('description', e.target.value)} />
					</div>

					<div className="grid gap-2">
						<div className="flex items-center justify-between gap-2">
							<Label>{isAlbum ? 'Pictures' : 'Files'} ({values.items.length})</Label>
							{hasLibrary ? (
								<MediaPicker
									multiple
									images={isAlbum}
									onPick={(assets) =>
										set('items', [
											...values.items,
											...assets.map((asset) => ({ url: mediaAddress(asset), name: asset.name, caption: '', mime_type: asset.mime_type, size: asset.size })),
										])
									}
								>
									<Button type="button" variant="outline" size="sm">
										<Images className="mr-2 size-4" />
										Add from library
									</Button>
								</MediaPicker>
							) : (
								<span className="text-muted-foreground text-xs">Adding files needs access to the media library.</span>
							)}
						</div>
						{values.items.length === 0 && <p className="text-muted-foreground rounded-md border border-dashed py-6 text-center text-sm">Nothing added yet.</p>}
						{values.items.map((item, index) => (
							<div key={`${item.url}-${index}`} className="flex items-center gap-2 rounded-md border p-2">
								<span className="bg-muted flex size-12 shrink-0 items-center justify-center overflow-hidden rounded">
									{item.mime_type.startsWith('image/') ? (
										// eslint-disable-next-line @next/next/no-img-element
										<img src={item.url} alt="" className="size-full object-cover" />
									) : (
										<FileText className="text-muted-foreground size-5" />
									)}
								</span>
								<div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2">
									<Input value={item.name} onChange={(e) => setItem(index, { name: e.target.value })} aria-label={`Name of item ${index + 1}`} className="h-8" />
									<Input value={item.caption} placeholder="Caption" onChange={(e) => setItem(index, { caption: e.target.value })} aria-label={`Caption of item ${index + 1}`} className="h-8" />
								</div>
								<Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move item ${index + 1} up`}>
									<ArrowUp className="size-4" />
								</Button>
								<Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === values.items.length - 1} onClick={() => move(index, 1)} aria-label={`Move item ${index + 1} down`}>
									<ArrowDown className="size-4" />
								</Button>
								<Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => set('items', values.items.filter((_, i) => i !== index))} aria-label={`Remove item ${index + 1}`}>
									<Trash2 className="size-4" />
								</Button>
							</div>
						))}
					</div>

					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
						<Button type="submit" disabled={save.isPending}>
							{save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
							{collection ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
