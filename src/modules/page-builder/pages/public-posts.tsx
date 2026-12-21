import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { getChosenLocale } from '@/features/setting/apis/get-chosen-locale';
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getLocalizer, getPageAlternates } from '@/features/setting/apis/get-localizer';
import { getCachedPublicPosts } from '@/modules/page-builder/ui/apis/public.cached';
import { PostCards } from '@/modules/page-builder/ui/components/render/content';
import { PublicShell } from '@/modules/page-builder/ui/components/site/public-shell';

type TProps = { searchParams: Promise<{ category?: string; page?: string }> };

export async function generateMetadata(): Promise<Metadata> {
	return { title: (await getContentLocale()) === 'en' ? 'News' : 'Berita', alternates: await getPageAlternates('/posts') };
}

export default async function PublicPostsPage({ searchParams }: TProps) {
	const [locale, localize] = await Promise.all([getContentLocale(), getLocalizer()]);
	const { category, page } = await searchParams;
	const current = Math.max(1, Number(page) || 1);
	// A category has an address per language, which says the language until the visitor picks one
	const listing = await getCachedPublicPosts({ locale: category ? await getChosenLocale() : locale, category, page: current });
	// The category in the visitor's language lives elsewhere
	if (category && listing.category_slug && listing.category_slug !== category) {
		redirect(localize(`/posts?category=${encodeURIComponent(listing.category_slug)}${current > 1 ? `&page=${current}` : ''}`));
	}
	const en = locale === 'en';
	const href = (target: number) => localize(`/posts?${category ? `category=${encodeURIComponent(category)}&` : ''}page=${target}`);

	return (
		<PublicShell title={listing.category ?? (en ? 'News' : 'Berita')}>
			{category && (
				<Link href={localize('/posts')} className="mb-6 inline-block text-sm underline">
					{en ? 'All news' : 'Semua berita'}
				</Link>
			)}
			{listing.posts.length > 0 ? (
				<PostCards posts={listing.posts} />
			) : (
				<EmptyState title={en ? 'There is nothing to read yet.' : 'Belum ada berita.'} />
			)}
			{listing.pages > 1 && (
				<nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4 text-sm">
					{current > 1 && <Link href={href(current - 1)} className="underline">{en ? 'Previous' : 'Sebelumnya'}</Link>}
					<span className="text-muted-foreground">{current} / {listing.pages}</span>
					{current < listing.pages && <Link href={href(current + 1)} className="underline">{en ? 'Next' : 'Berikutnya'}</Link>}
				</nav>
			)}
		</PublicShell>
	);
}
