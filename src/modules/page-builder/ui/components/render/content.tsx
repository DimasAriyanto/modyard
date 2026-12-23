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

export type TPostLook = { variant?: 'grid' | 'featured' | 'list'; showCategory?: boolean; showDate?: boolean; showCover?: boolean; showSummary?: boolean };

/** One post. `row` puts the picture beside the words, `large` gives the words more room */
function PostCard({ post, look, row, large }: { post: TPostCard; look: TPostLook; row?: boolean; large?: boolean }) {
	const { showCategory = true, showDate = true, showCover = true, showSummary = true } = look;
	const meta = [showCategory && post.category?.name, showDate && post.published_at && formatDay(post.published_at, post.locale)].filter(Boolean).join(' · ');

	return (
		<article className={cn('group relative flex overflow-hidden rounded-lg border border-current/15', row ? 'flex-row' : 'flex-col', large && '@2xl:flex-row')}>
			{showCover &&
				(post.cover_url ? (
					<Picture src={post.cover_url} alt="" className={cn('object-cover', row ? 'aspect-video w-32 shrink-0 @2xl:w-48' : 'aspect-video w-full', large && '@2xl:w-1/2')} />
				) : (
					<div className={cn('bg-current/5', row ? 'aspect-video w-32 shrink-0 @2xl:w-48' : 'aspect-video w-full', large && '@2xl:w-1/2')} />
				))}
			<div className={cn('flex flex-1 flex-col gap-2 p-4', large && '@2xl:justify-center @2xl:p-8')}>
				{meta && <p className="text-xs opacity-70">{meta}</p>}
				<h3 className={cn('font-semibold', large && '@2xl:text-2xl')}>
					{/* The link covers the whole card */}
					<Link href={post.path} className="after:absolute after:inset-0 group-hover:underline">
						{post.title}
					</Link>
				</h3>
				{showSummary && post.seo_description && <p className="text-sm opacity-80">{post.seo_description}</p>}
			</div>
		</article>
	);
}

export function PostCards({ posts, columns = 3, look = {} }: { posts: TPostCard[]; columns?: number; look?: TPostLook }) {
	if (look.variant === 'list') {
		return (
			<div className="flex flex-col gap-4 text-left">
				{posts.map((post) => (
					<PostCard key={post.slug} post={post} look={look} row />
				))}
			</div>
		);
	}

	// The first post is the one to read first, so it gets the width and the rest follow below
	const featured = look.variant === 'featured';
	const first = featured ? posts[0] : undefined;
	const rest = featured ? posts.slice(1) : posts;

	return (
		<div className="flex flex-col gap-6 text-left">
			{first && <PostCard post={first} look={look} large />}
			{rest.length > 0 && (
				<div className={cn('grid gap-6', GRID_COLUMNS[columns])}>
					{rest.map((post) => (
						<PostCard key={post.slug} post={post} look={look} />
					))}
				</div>
			)}
		</div>
	);
}

export function AlbumPictures({ items, columns = 3, lightbox = true, editing = false, gap, limit }: { items: TCollectionItem[]; columns?: number; lightbox?: boolean; editing?: boolean; gap?: 'sm' | 'md' | 'lg'; limit?: number }) {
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
				gap,
				limit,
				showCaptions: items.some((item) => item.caption),
				items: items.map((item) => ({ url: item.url, alt: item.name, caption: item.caption })),
			}}
		/>
	);
}

export type TDownloadLook = { layout?: 'list' | 'grid'; buttonLabel?: string; showSize?: boolean; showType?: boolean };

/** The kind of file as a short word, from its name or address: `PDF` for `report.pdf` */
export function fileType(file: { name: string; url: string }) {
	const extension = /\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1] ?? /\.([a-z0-9]{1,5})(?:[?#]|$)/i.exec(file.url)?.[1];

	return extension?.toUpperCase() ?? '';
}

export function DownloadList({ items, look = {} }: { items: TCollectionItem[]; look?: TDownloadLook }) {
	const { layout = 'list', buttonLabel, showSize = true, showType = false } = look;
	const grid = layout === 'grid';

	return (
		<ul className={cn('text-left', grid ? 'grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3' : 'divide-y divide-current/10 rounded-lg border border-current/15')}>
			{items.map((file, index) => (
				<li key={index} className={cn('flex gap-3 p-4', grid ? 'flex-col rounded-lg border border-current/15' : 'items-center')}>
					<FileText className="size-5 shrink-0 opacity-60" />
					<div className="min-w-0 flex-1">
						<p className={cn('font-medium', !grid && 'truncate')}>{file.name}</p>
						<p className="text-xs opacity-70">{[file.caption, showType && fileType(file), showSize && file.size > 0 && formatSize(file.size)].filter(Boolean).join(' · ')}</p>
					</div>
					<a
						href={file.url}
						download={file.name}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-current/30 px-3 py-1.5 text-sm font-medium hover:bg-current/5"
					>
						<Download className="size-4" />
						<span className={cn(!grid && 'sr-only @2xl:not-sr-only')}>{buttonLabel || 'Download'}</span>
					</a>
				</li>
			))}
		</ul>
	);
}
