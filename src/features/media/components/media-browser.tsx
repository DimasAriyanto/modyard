'use client';

import { useState } from 'react';
import { Check, ChevronRight, FileText, Film, Folder, FolderPlus, Home, Loader2, MoreVertical, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/libs/utils';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { EmptyState } from '@/components/ui/empty-state';
import { useCan } from '@/contexts/auth-context';
import { UNUSED_AFTER_DAYS, type TMediaAsset, type TMediaFolder } from '@/contracts/media';
import { AssetUsage } from './asset-usage';
import * as mediaApi from '../apis/media.api';
import { useAssets, useAssetUsage, useFolders, useMediaMutation } from '../hooks/use-media';

const PAGE_SIZE = 24;
const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';

type TNameDialog = { mode: 'new' } | { mode: 'rename'; folder: TMediaFolder } | { mode: 'asset'; asset: TMediaAsset };
type TDeleteTarget = { kind: 'folder'; id: string; name: string } | { kind: 'asset'; id: string; name: string };

/** Name, and for a file also its description, in a small dialog */
function NameDialog({ target, parentId, onClose }: { target: TNameDialog; parentId: string | null; onClose: () => void }) {
	const [name, setName] = useState(target.mode === 'new' ? '' : target.mode === 'rename' ? target.folder.name : target.asset.name);
	const [alt, setAlt] = useState(target.mode === 'asset' ? (target.asset.alt_text ?? '') : '');
	const save = useMediaMutation(async () => {
		if (target.mode === 'new') await mediaApi.createFolder({ name, parent_id: parentId });
		else if (target.mode === 'rename') await mediaApi.renameFolder(target.folder.id, { name });
		else await mediaApi.updateAsset(target.asset.id, { name, alt_text: alt });
	});

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		event.stopPropagation();
		save.mutate(undefined, { onSuccess: onClose, onError: toastMutationError });
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-md" aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>{target.mode === 'new' ? 'New folder' : target.mode === 'rename' ? 'Rename folder' : 'File details'}</DialogTitle>
				</DialogHeader>
				<form onSubmit={submit} className="grid gap-4">
					<div className="grid gap-2">
						<Label htmlFor="media-name">Name</Label>
						<Input id="media-name" value={name} onChange={(event) => setName(event.target.value)} autoFocus />
					</div>
					{target.mode === 'asset' && (
						<>
							<div className="grid gap-2">
								<Label htmlFor="media-alt">Description for screen readers</Label>
								<Input id="media-alt" value={alt} onChange={(event) => setAlt(event.target.value)} />
							</div>
							<p className="text-muted-foreground text-xs break-all">{target.asset.url}</p>
							<div className="grid gap-2">
								<p className="text-sm font-medium">Used in</p>
								<AssetUsage assetId={target.asset.id} />
							</div>
						</>
					)}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
						<Button type="submit" disabled={!name.trim() || save.isPending}>Save</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

interface MediaBrowserProps {
	/** Only pictures can be listed and chosen */
	images?: boolean;
	/** Present when files are being chosen rather than managed */
	selected?: TMediaAsset[];
	onToggle?: (asset: TMediaAsset) => void;
}

export function MediaBrowser({ images, selected, onToggle }: MediaBrowserProps) {
	const canManage = useCan('menu.media.manage');
	const [folderId, setFolderId] = useState<string | null>(null);
	const [search, setSearch] = useState('');
	const [page, setPage] = useState(1);
	const [dialog, setDialog] = useState<TNameDialog | null>(null);
	const [deleting, setDeleting] = useState<TDeleteTarget | null>(null);
	const [uploading, setUploading] = useState(0);
	// The cleanup view: old files that nothing uses, which can be picked and deleted together
	const [unused, setUnused] = useState(false);
	const [marked, setMarked] = useState<string[]>([]);
	const [confirmingCleanup, setConfirmingCleanup] = useState(false);

	const folderQuery = useFolders();
	const assetQuery = useAssets({ page, limit: PAGE_SIZE, search: search || undefined, folder_id: folderId ?? undefined, images, unused });
	const folders = folderQuery.data?.data ?? [];
	const assets = assetQuery.data?.data ?? [];
	const total = assetQuery.data?.meta?.pagination?.total ?? 0;
	const shownFolders = search || unused ? [] : folders.filter((folder) => folder.parent_id === folderId);
	const choosing = !!onToggle;
	const cleaning = unused && canManage && !choosing;

	// From the root down to the open folder
	const trail: TMediaFolder[] = [];
	for (let current = folders.find((folder) => folder.id === folderId); current; current = folders.find((folder) => folder.id === current!.parent_id)) {
		trail.unshift(current);
	}

	const toggleUnused = () => {
		setUnused((value) => !value);
		setMarked([]);
		setPage(1);
	};

	const open = (id: string | null) => {
		setUnused(false);
		setMarked([]);
		setFolderId(id);
		setSearch('');
		setPage(1);
	};

	const upload = useMediaMutation((file: File) => mediaApi.uploadToLibrary(file, folderId));
	const uploadAll = async (files: FileList | null) => {
		const list = [...(files ?? [])];
		setUploading(list.length);

		// One at a time, so one refused file does not stop the rest
		for (const file of list) {
			try {
				const { data } = await upload.mutateAsync(file);
				if (data.reused) toast.info('Already in the library', { description: `${file.name} was not added again.` });
				if (choosing && (!images || data.asset.mime_type.startsWith('image/'))) onToggle(data.asset);
			} catch (error) {
				toast.error(`${file.name}: ${getErrorMessage(error)}`);
			}
			setUploading((left) => left - 1);
		}
	};

	// A file that pages still use is only deleted after the person has seen which, and chose to go on
	const usage = useAssetUsage(deleting?.kind === 'asset' ? deleting.id : undefined);
	const usedBy = usage.data?.data.length ?? 0;
	const remove = useMediaMutation((target: TDeleteTarget) =>
		target.kind === 'folder' ? mediaApi.deleteFolder(target.id) : mediaApi.deleteAsset(target.id, usedBy > 0),
	);

	const cleanup = useMediaMutation(() => mediaApi.deleteUnusedAssets(marked));
	const runCleanup = () =>
		cleanup.mutate(undefined, {
			onSuccess: ({ data }) => {
				toast.success(data.deleted ? `${data.deleted} ${data.deleted === 1 ? 'file' : 'files'} deleted` : 'Nothing was deleted', {
					description: data.skipped ? `${data.skipped} skipped: used or added recently.` : undefined,
				});
				setMarked([]);
				setConfirmingCleanup(false);
			},
			onError: toastMutationError,
		});

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<Input
					value={search}
					onChange={(event) => {
						setSearch(event.target.value);
						setPage(1);
					}}
					placeholder="Search all files"
					aria-label="Search all files"
					className="h-9 max-w-xs"
				/>
				{canManage && !choosing && (
					<Button type="button" variant={unused ? 'secondary' : 'outline'} size="sm" aria-pressed={unused} onClick={toggleUnused}>
						Unused files
					</Button>
				)}
				{canManage && (
					<div className="ml-auto flex gap-2">
						<Button type="button" variant="outline" size="sm" onClick={() => setDialog({ mode: 'new' })}>
							<FolderPlus className="mr-1 size-4" />
							New folder
						</Button>
						<Button size="sm" asChild disabled={uploading > 0}>
							<label className="cursor-pointer">
								{uploading > 0 ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Upload className="mr-1 size-4" />}
								{uploading > 0 ? `Uploading ${uploading}` : 'Upload'}
								<input
									type="file"
									multiple
									accept={images ? 'image/png,image/jpeg,image/gif,image/webp' : ACCEPT}
									className="sr-only"
									disabled={uploading > 0}
									onChange={(event) => {
										void uploadAll(event.target.files);
										event.target.value = '';
									}}
								/>
							</label>
						</Button>
					</div>
				)}
			</div>

 			{cleaning && (
				<div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
					<span className="text-muted-foreground min-w-0 flex-1">
						Files older than {UNUSED_AFTER_DAYS} days that no page, product or setting uses. Check before deleting: a file used somewhere that is not tracked would show a broken link.
					</span>
					<Button type="button" variant="outline" size="sm" disabled={assets.length === 0} onClick={() => setMarked(marked.length === assets.length ? [] : assets.map((asset) => asset.id))}>
						{marked.length === assets.length && assets.length > 0 ? 'Clear selection' : 'Select all on this page'}
					</Button>
					<Button type="button" variant="destructive" size="sm" disabled={marked.length === 0} onClick={() => setConfirmingCleanup(true)}>
						Delete selected ({marked.length})
					</Button>
				</div>
			)}

			<nav aria-label="Folder" className="text-muted-foreground flex flex-wrap items-center gap-1 text-sm">
				<button type="button" className="hover:text-foreground flex items-center gap-1" onClick={() => open(null)}>
					<Home className="size-3.5" />
					Library
				</button>
				{trail.map((folder) => (
					<span key={folder.id} className="flex items-center gap-1">
						<ChevronRight className="size-3.5" />
						<button type="button" className="hover:text-foreground" onClick={() => open(folder.id)}>{folder.name}</button>
					</span>
				))}
			</nav>

			{shownFolders.length > 0 && (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
					{shownFolders.map((folder) => (
						<div key={folder.id} className="hover:border-primary/60 flex items-center gap-2 rounded-md border p-2">
							<button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm" onClick={() => open(folder.id)}>
								<Folder className="text-muted-foreground size-5 shrink-0" />
								<span className="truncate">{folder.name}</span>
							</button>
							{canManage && !choosing && (
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button variant="ghost" size="sm" className="size-7 p-0" aria-label={`Manage folder ${folder.name}`}>
											<MoreVertical className="size-4" />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end">
										<DropdownMenuItem onSelect={() => setDialog({ mode: 'rename', folder })}>Rename</DropdownMenuItem>
										<DropdownMenuItem variant="destructive" onSelect={() => setDeleting({ kind: 'folder', id: folder.id, name: folder.name })}>
											Delete
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							)}
						</div>
					))}
				</div>
			)}

			{assetQuery.isLoading ? (
				<Skeleton className="h-48 w-full" />
			) : assets.length === 0 ? (
				<EmptyState title={search ? 'No file matches.' : unused ? 'No unused files.' : 'No files here yet.'} className="rounded-md border border-dashed" />
			) : (
				<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
					{assets.map((asset) => {
						const picked = !!selected?.some((item) => item.id === asset.id);
						const preview = asset.mime_type.startsWith('image/') ? (
							// eslint-disable-next-line @next/next/no-img-element -- the file may live on any storage host
							<img src={asset.url} alt={asset.alt_text ?? ''} loading="lazy" className="size-full object-cover" />
						) : asset.mime_type.startsWith('video/') ? (
							<Film className="text-muted-foreground size-8" />
						) : (
							<FileText className="text-muted-foreground size-8" />
						);

						return (
							<li key={asset.id} className={cn('overflow-hidden rounded-md border', picked && 'border-primary ring-primary ring-1')}>
								<button
									type="button"
									className="bg-muted/40 relative flex aspect-square w-full items-center justify-center"
									aria-label={asset.name}
									aria-pressed={choosing ? picked : cleaning ? marked.includes(asset.id) : undefined}
									onClick={() => (choosing ? onToggle(asset) : cleaning ? setMarked((list) => (list.includes(asset.id) ? list.filter((id) => id !== asset.id) : [...list, asset.id])) : canManage ? setDialog({ mode: 'asset', asset }) : window.open(asset.url, '_blank'))}
								>
									{preview}
									{cleaning && (
										// The tile itself is the button, so this only shows the state
										<span className={cn('bg-background absolute top-1 left-1 flex size-5 items-center justify-center rounded border', marked.includes(asset.id) && 'bg-primary text-primary-foreground border-primary')}>
											{marked.includes(asset.id) && <Check className="size-3" />}
										</span>
									)}
									{picked && (
										<span className="bg-primary text-primary-foreground absolute top-1 right-1 flex size-5 items-center justify-center rounded-full">
											<Check className="size-3" />
										</span>
									)}
								</button>
								<div className="flex items-center gap-1 px-2 py-1">
									<span className={cn('min-w-0 flex-1 truncate text-xs', choosing && 'cursor-pointer')} title={asset.name} onClick={choosing ? () => onToggle(asset) : undefined}>{asset.name}</span>
									{!choosing && (
										<DropdownMenu>
											<DropdownMenuTrigger asChild>
												<Button variant="ghost" size="sm" className="size-6 p-0" aria-label={`Manage ${asset.name}`}>
													<MoreVertical className="size-3.5" />
												</Button>
											</DropdownMenuTrigger>
											<DropdownMenuContent align="end">
												<DropdownMenuItem onSelect={() => window.open(asset.url, '_blank')}>Open</DropdownMenuItem>
												<DropdownMenuItem
													onSelect={() => navigator.clipboard.writeText(new URL(asset.url, window.location.origin).href).then(() => toast.success('Link copied'))}
												>
													Copy link
												</DropdownMenuItem>
												{canManage && (
													<>
														<DropdownMenuItem onSelect={() => setDialog({ mode: 'asset', asset })}>Details</DropdownMenuItem>
														<DropdownMenuItem variant="destructive" onSelect={() => setDeleting({ kind: 'asset', id: asset.id, name: asset.name })}>
															Delete
														</DropdownMenuItem>
													</>
												)}
											</DropdownMenuContent>
										</DropdownMenu>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}

			{total > PAGE_SIZE && (
				<div className="flex items-center justify-end gap-2 text-sm">
					<span className="text-muted-foreground">Page {page} of {Math.ceil(total / PAGE_SIZE)}</span>
					<Button type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
					<Button type="button" variant="outline" size="sm" disabled={page * PAGE_SIZE >= total} onClick={() => setPage(page + 1)}>Next</Button>
				</div>
			)}

			{dialog && <NameDialog target={dialog} parentId={folderId} onClose={() => setDialog(null)} />}

			<AlertDialog open={confirmingCleanup} onOpenChange={setConfirmingCleanup}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete {marked.length} {marked.length === 1 ? 'file' : 'files'}?</AlertDialogTitle>
						<AlertDialogDescription>They are removed from storage and cannot be restored. A file that was used or added since this list was shown is skipped.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction className="bg-destructive hover:bg-destructive/90" disabled={cleanup.isPending} onClick={(event) => { event.preventDefault(); runCleanup(); }}>
							Delete
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog open={!!deleting} onOpenChange={(value) => !value && setDeleting(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete &quot;{deleting?.name}&quot;?</AlertDialogTitle>
						<AlertDialogDescription>
							{deleting?.kind === 'folder'
								? 'Only an empty folder can be deleted.'
								: usedBy > 0
									? `This file is used in ${usedBy} ${usedBy === 1 ? 'place' : 'places'}. If you delete it, they will show a broken link:`
									: 'The file is removed from storage. Albums, downloads and the site settings are not checked, so one of them may still use it.'}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{deleting?.kind === 'asset' && usedBy > 0 && <AssetUsage assetId={deleting.id} />}
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive hover:bg-destructive/90"
							disabled={deleting?.kind === 'asset' && usage.isLoading}
							onClick={() => deleting && remove.mutate(deleting, { onError: toastMutationError })}
						>
							{usedBy > 0 ? 'Delete anyway' : 'Delete'}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
