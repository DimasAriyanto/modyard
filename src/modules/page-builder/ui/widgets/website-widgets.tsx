'use client';

import Link from 'next/link';
import { ExternalLink, FilePen, Images, Inbox, Newspaper, PanelsTopLeft, Plus } from 'lucide-react';
import { StatCard } from '@/components/stat-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useAuthContext } from '@/contexts/auth-context';
import dayjs from '@/libs/dayjs';
import type { TDashboardEntry } from '@/modules/page-builder/site-contracts';
import { useWebsiteSummary } from '@/modules/page-builder/ui/hooks/use-site';

const base = '/gundala-admin/d';
const editorUrl = (entry: TDashboardEntry) => `${base}/${entry.type === 'page' ? 'page-builder' : 'posts'}/${entry.id}`;

function Count({ icon, label, href, pick }: { icon: React.ElementType; label: string; href?: string; pick: 'published_pages' | 'published_posts' | 'drafts' | 'media' | 'unread_submissions' }) {
	const { data, isLoading, isError } = useWebsiteSummary();

	return <StatCard icon={icon} label={label} href={href} isLoading={isLoading} value={data?.data?.[pick] ?? '-'} hint={isError ? 'Failed to load' : undefined} />;
}

export const PublishedPagesWidget = () => <Count icon={PanelsTopLeft} label="Published pages" href={`${base}/page-builder`} pick="published_pages" />;
export const PublishedPostsWidget = () => <Count icon={Newspaper} label="Published posts" href={`${base}/posts`} pick="published_posts" />;
export const DraftsWidget = () => <Count icon={FilePen} label="Drafts" pick="drafts" />;
export const MediaFilesWidget = () => <Count icon={Images} label="Media files" href={`${base}/media`} pick="media" />;

export const UnreadSubmissionsWidget = () => <Count icon={Inbox} label="Unread submissions" href={`${base}/submissions?unread=true`} pick="unread_submissions" />;

function EntryList({ title, entries, dateOf, empty }: { title: string; entries: TDashboardEntry[] | undefined; dateOf: (entry: TDashboardEntry) => string; empty: string }) {
	const { isLoading, isError } = useWebsiteSummary();

	return (
		<Card>
			<CardHeader>
				<CardTitle>{title}</CardTitle>
			</CardHeader>
			<CardContent>
				{isLoading ? (
					<Skeleton className="h-10 w-full" />
				) : isError || !entries ? (
					<p className="text-sm text-destructive">Failed to load.</p>
				) : entries.length === 0 ? (
					<p className="text-sm text-muted-foreground">{empty}</p>
				) : (
					<ul className="divide-y">
						{entries.map((entry) => (
							<li key={entry.id}>
								<Link href={editorUrl(entry)} className="flex items-center justify-between gap-3 py-2 text-sm hover:underline">
									<span className="min-w-0 truncate">{entry.title}</span>
									<span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
										<Badge variant="secondary">{entry.type === 'page' ? 'Page' : 'Post'}</Badge>
										{entry.locale.toUpperCase()} · {dateOf(entry)}
									</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}

const day = (value: string) => dayjs(value).format('D MMM');

/** Shortcuts, then what is unfinished next to what went out last */
export function WebsiteActivityWidget() {
	const summary = useWebsiteSummary().data?.data;
	const { role, permissions } = useAuthContext();
	const can = (key: string) => role === 'admin' || (permissions ?? []).some((permission) => permission === key);

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap gap-2">
				{can('menu.post.manage') && (
					<Button size="sm" asChild>
						<Link href={`${base}/posts?new=1`}>
							<Plus className="size-4 mr-1.5" />
							New post
						</Link>
					</Button>
				)}
				{can('menu.page.manage') && (
					<Button size="sm" variant="outline" asChild>
						<Link href={`${base}/page-builder?new=1`}>
							<Plus className="size-4 mr-1.5" />
							New page
						</Link>
					</Button>
				)}
				<Button size="sm" variant="ghost" asChild>
					<a href="/" target="_blank" rel="noreferrer">
						<ExternalLink className="size-4 mr-1.5" />
						View site
					</a>
				</Button>
			</div>
			<div className="grid gap-4 lg:grid-cols-2">
				<EntryList title="Continue editing" entries={summary?.continue_editing} dateOf={(entry) => day(entry.updated_at)} empty="No drafts." />
				<EntryList
					title="Recently published"
					entries={summary?.recently_published}
					dateOf={(entry) => day(entry.published_at ?? entry.updated_at)}
					empty="Nothing published yet."
				/>
			</div>
		</div>
	);
}
