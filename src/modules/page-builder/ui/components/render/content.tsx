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
