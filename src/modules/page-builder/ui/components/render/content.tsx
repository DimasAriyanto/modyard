/** Posts, albums and download lists, used by blocks and by their own public pages. Isomorphic */
import Link from 'next/link';
import { Download, FileText } from 'lucide-react';
import { cn } from '@/libs/utils';
import type { TCollectionItem, TPostCard } from '@/modules/page-builder/contracts';
import { Gallery } from './gallery';
import { GRID_COLUMNS, Picture } from './parts';

/** Stored times are UTC without a zone; the day is shown the same wherever it is rendered */
export function formatDay(value: string, locale: string) {
	const date = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) || value.length === 10 ? value : `${value.replace(' ', 'T')}Z`);

	return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(date);
}

const formatSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function PostCards({ posts, columns = 3 }: { posts: TPostCard[]; columns?: number }) {
	return (
		<div className={cn('grid gap-6 text-left', GRID_COLUMNS[columns])}>
			{posts.map((post) => (
				<article key={post.slug} className="group relative flex flex-col overflow-hidden rounded-lg border border-current/15">
					{post.cover_url ? (
						<Picture src={post.cover_url} alt="" className="aspect-video w-full object-cover" />
					) : (
						<div className="aspect-video w-full bg-current/5" />
					)}
					<div className="flex flex-1 flex-col gap-2 p-4">
						<p className="text-xs opacity-70">{[post.category?.name, post.published_at && formatDay(post.published_at, post.locale)].filter(Boolean).join(' · ')}</p>
						<h3 className="font-semibold">
							{/* The link covers the whole card */}
							<Link href={post.path} className="after:absolute after:inset-0 group-hover:underline">
								{post.title}
							</Link>
						</h3>
						{post.seo_description && <p className="text-sm opacity-80">{post.seo_description}</p>}
					</div>
				</article>
			))}
		</div>
	);
}

export function AlbumPictures({ items, columns = 3, lightbox = true, editing = false }: { items: TCollectionItem[]; columns?: number; lightbox?: boolean; editing?: boolean }) {
	return (
		<Gallery
			editing={editing}
			block={{
				type: 'gallery',
				heading: '',
				layout: 'grid',
				aspect: 'square',
				columns,
				lightbox,
				showCaptions: items.some((item) => item.caption),
				items: items.map((item) => ({ url: item.url, alt: item.name, caption: item.caption })),
			}}
		/>
	);
}

export function DownloadList({ items }: { items: TCollectionItem[] }) {
	return (
		<ul className="divide-y divide-current/10 rounded-lg border border-current/15 text-left">
			{items.map((file, index) => (
				<li key={index} className="flex items-center gap-3 p-4">
					<FileText className="size-5 shrink-0 opacity-60" />
					<div className="min-w-0 flex-1">
						<p className="truncate font-medium">{file.name}</p>
						<p className="text-xs opacity-70">{[file.caption, file.size > 0 && formatSize(file.size)].filter(Boolean).join(' · ')}</p>
					</div>
					<a
						href={file.url}
						download={file.name}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-current/30 px-3 py-1.5 text-sm font-medium hover:bg-current/5"
					>
						<Download className="size-4" />
						<span className="sr-only @2xl:not-sr-only">Download</span>
					</a>
				</li>
			))}
		</ul>
	);
}
