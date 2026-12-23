'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TContentLocale } from '@/contracts';
import type { TPageBlock, TSearchListing } from '@/modules/page-builder/contracts';
import { getPublicSearch } from '@/modules/page-builder/ui/apis/content.api';
import { MAX_QUERY_LENGTH } from '@/modules/page-builder/search-text';

type TBlock = Extract<TPageBlock, { type: 'search' }>;

const WORDS = {
	en: { search: 'Search', placeholder: 'Search this website', post: 'Post', none: 'Nothing matches', found: (total: number) => `${total} ${total === 1 ? 'result' : 'results'}`, previous: 'Previous', next: 'Next', failed: 'The search did not work. Try again.' },
	id: { search: 'Cari', placeholder: 'Cari di situs ini', post: 'Berita', none: 'Tidak ada yang cocok', found: (total: number) => `${total} hasil`, previous: 'Sebelumnya', next: 'Berikutnya', failed: 'Pencarian gagal. Coba lagi.' },
};

/**
 * A search box over the words of every published page and post. What was typed and the page of results are kept in the
 * address (`q`, `page`), so a search can be shared; the results come from the browser, as they depend on it.
 * On the editor canvas it only shows the box.
 */
export function SearchBox({ block, editing }: { block: TBlock; editing: boolean }) {
	const locale = useLocale();
	const words = WORDS[locale === 'en' ? 'en' : 'id'];
	const [query, setQuery] = useState('');
	const [listing, setListing] = useState<TSearchListing | null>(null);
	const [asked, setAsked] = useState({ q: '', page: 1 });
	const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');

	const run = async (q: string, page: number) => {
		setAsked({ q, page });
		if (!q) {
			setListing(null);
			setState('idle');
			return;
		}
		setState('busy');
		try {
			setListing(await getPublicSearch({ q, locale: locale as TContentLocale, page, per_page: block.perPage }));
			setState('idle');
		} catch {
			setState('failed');
		}
	};

	const ask = (q: string, page = 1) => {
		const params = new URLSearchParams();
		if (q) params.set('q', q);
		if (page > 1) params.set('page', String(page));
		window.history.replaceState(null, '', `${window.location.pathname}${params.size ? `?${params}` : ''}`);
		void run(q, page);
	};

	// A shared address brings its own search, which is only known once the page is in the browser
	useEffect(() => {
		if (editing) return;
		const params = new URLSearchParams(window.location.search);
		const q = (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH);
		if (!q) return;

		// eslint-disable-next-line react-hooks/set-state-in-effect
		setQuery(q);
		void run(q, Math.max(1, Number(params.get('page')) || 1));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page is shown
	}, []);

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-6 text-left">
			<form
				role="search"
				className="flex gap-2"
				onSubmit={(event) => {
					event.preventDefault();
					if (!editing) ask(query.trim());
				}}
			>
				<Input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={MAX_QUERY_LENGTH} placeholder={block.placeholder || words.placeholder} aria-label={block.placeholder || words.placeholder} />
				<Button type="submit">{words.search}</Button>
			</form>

			<div aria-live="polite" aria-busy={state === 'busy'}>
				{state === 'failed' && <p className="text-destructive text-sm">{words.failed}</p>}
				{listing && state !== 'failed' && (
					<div className={state === 'busy' ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
						<p className="mb-4 text-sm opacity-70">{listing.total ? words.found(listing.total) : words.none}</p>
						<ul className="divide-y divide-current/15">
							{listing.results.map((result) => (
								<li key={result.path} className="py-4">
									<Link href={result.path} className="text-lg font-medium underline-offset-4 hover:underline">
										{result.title}
									</Link>
									{result.kind === 'post' && <span className="ml-2 text-xs uppercase opacity-60">{words.post}</span>}
									<p className="mt-1 text-sm opacity-80">{result.snippet}</p>
								</li>
							))}
						</ul>
					</div>
				)}
			</div>

			{listing && listing.pages > 1 && !editing && (
				<nav aria-label="Pagination" className="flex items-center justify-center gap-4 text-sm">
					<Button type="button" variant="outline" size="sm" disabled={asked.page <= 1 || state === 'busy'} onClick={() => ask(asked.q, asked.page - 1)}>
						{words.previous}
					</Button>
					<span className="opacity-70">
						{asked.page} / {listing.pages}
					</span>
					<Button type="button" variant="outline" size="sm" disabled={asked.page >= listing.pages || state === 'busy'} onClick={() => ask(asked.q, asked.page + 1)}>
						{words.next}
					</Button>
				</nav>
			)}
		</div>
	);
}
