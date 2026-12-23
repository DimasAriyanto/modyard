'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { TContentLocale } from '@/contracts';
import { POST_SORTS, type TPageBlock, type TPostCard, type TPostList } from '@/modules/page-builder/contracts';
import { getPublicPosts } from '@/modules/page-builder/ui/apis/content.api';
import { PostCards, type TPostLook } from './content';

type TBlock = Extract<TPageBlock, { type: 'post-list' }>;
type TSort = (typeof POST_SORTS)[number];
type TChoices = { search: string; category: string; sort: TSort; page: number };

const ALL = 'all';
const WORDS = {
	en: { search: 'Search', placeholder: 'Search posts', all: 'All categories', newest: 'Newest first', oldest: 'Oldest first', title: 'By title', previous: 'Previous', next: 'Next', none: 'No post matches.' },
	id: { search: 'Cari', placeholder: 'Cari berita', all: 'Semua kategori', newest: 'Terbaru', oldest: 'Terlama', title: 'Menurut judul', previous: 'Sebelumnya', next: 'Berikutnya', none: 'Tidak ada berita yang cocok.' },
};

/** How each view draws its posts: cards in a grid, rows with a picture, or short rows */
const LOOKS: Record<NonNullable<TBlock['view']>, TPostLook> = {
	grid: { variant: 'grid' },
	cards: { variant: 'list' },
	compact: { variant: 'list', showCover: false, showSummary: false },
};

/** What an address says about the list: the search, the category, the order and the page */
function choicesFrom(search: string): TChoices {
	const params = new URLSearchParams(search);
	const asked = params.get('sort') ?? '';

	return {
		search: (params.get('q') ?? '').slice(0, 100),
		category: params.get('category') ?? ALL,
		sort: (POST_SORTS as readonly string[]).includes(asked) ? (asked as TSort) : 'newest',
		page: Math.max(1, Number(params.get('page')) || 1),
	};
}

/**
 * A list of posts that is searched, filtered and paged in the browser. The first page comes with the page, so it is
 * there for search engines and before the script runs; what the visitor picks afterwards is kept in the address.
 * On the editor canvas it only shows the first page.
 */
export function PostList({ block, data, editing }: { block: TBlock; data: TPostList; editing: boolean }) {
	const words = WORDS[data.locale === 'en' ? 'en' : 'id'];
	const [posts, setPosts] = useState<TPostCard[]>(data.posts);
	const [pages, setPages] = useState(data.pages);
	const [query, setQuery] = useState('');
	const [choices, setChoices] = useState<TChoices>({ search: '', category: ALL, sort: 'newest', page: 1 });
	const [busy, setBusy] = useState(false);

	const load = async (next: TChoices) => {
		setBusy(true);
		try {
			const result = await getPublicPosts({
				locale: data.locale as TContentLocale,
				search: next.search || undefined,
				category: next.category === ALL ? undefined : next.category,
				sort: next.sort,
				page: next.page,
				per_page: block.perPage,
			});
			setPosts(result.posts);
			setPages(result.pages);
		} catch {
			// What was shown stays as it was
		} finally {
			setBusy(false);
		}
	};

	/** Takes the new choices, keeps them in the address and asks for the posts that match */
	const change = (patch: Partial<TChoices>) => {
		const next = { ...choices, page: 1, ...patch };
		setChoices(next);

		const params = new URLSearchParams();
		if (next.search) params.set('q', next.search);
		if (next.category !== ALL) params.set('category', next.category);
		if (next.sort !== 'newest') params.set('sort', next.sort);
		if (next.page > 1) params.set('page', String(next.page));
		window.history.replaceState(null, '', `${window.location.pathname}${params.size ? `?${params}` : ''}`);
		void load(next);
	};

	// A shared address brings its own search, category, order and page, which is only known once the page is in the browser
	useEffect(() => {
		if (editing) return;
		const next = choicesFrom(window.location.search);
		if (!next.search && next.category === ALL && next.sort === 'newest' && next.page === 1) return;

		/* eslint-disable react-hooks/set-state-in-effect */
		setQuery(next.search);
		setChoices(next);
		/* eslint-enable react-hooks/set-state-in-effect */
		void load(next);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page is shown
	}, []);

	const { showSearch = true, showCategories = true, showSort = false } = block;
	const hasControls = (showSearch || (showCategories && data.categories.length > 0) || showSort) && !editing;

	return (
		<div className="flex flex-col gap-6">
			{hasControls && (
				<div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center">
					{showSearch && (
						<form
							role="search"
							className="flex flex-1 gap-2"
							onSubmit={(event) => {
								event.preventDefault();
								change({ search: query.trim() });
							}}
						>
							<Input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} placeholder={words.placeholder} aria-label={words.placeholder} />
							<Button type="submit" variant="outline">
								{words.search}
							</Button>
						</form>
					)}
					{showCategories && data.categories.length > 0 && (
						<Select value={choices.category} onValueChange={(value) => change({ category: value })}>
							<SelectTrigger aria-label={words.all} className="@2xl:w-56">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={ALL}>{words.all}</SelectItem>
								{data.categories.map((item) => (
									<SelectItem key={item.slug} value={item.slug}>
										{item.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
					{showSort && (
						<Select value={choices.sort} onValueChange={(value) => change({ sort: value as TSort })}>
							<SelectTrigger aria-label={words.newest} className="@2xl:w-44">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{POST_SORTS.map((value) => (
									<SelectItem key={value} value={value}>
										{words[value]}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
				</div>
			)}

			<div aria-busy={busy} className={busy ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
				{posts.length ? <PostCards posts={posts} columns={block.columns} look={LOOKS[block.view ?? 'grid']} /> : <p className="py-8 text-center text-sm opacity-70">{words.none}</p>}
			</div>

			{pages > 1 && !editing && (
				<nav aria-label="Pagination" className="flex items-center justify-center gap-4 text-sm">
					<Button type="button" variant="outline" size="sm" disabled={choices.page <= 1 || busy} onClick={() => change({ page: choices.page - 1 })}>
						{words.previous}
					</Button>
					<span className="opacity-70">
						{choices.page} / {pages}
					</span>
					<Button type="button" variant="outline" size="sm" disabled={choices.page >= pages || busy} onClick={() => change({ page: choices.page + 1 })}>
						{words.next}
					</Button>
				</nav>
			)}
		</div>
	);
}
