import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getChosenLocale } from '@/features/setting/apis/get-chosen-locale';
import { getDefaultLocale, getLocalizer } from '@/features/setting/apis/get-localizer';
import { getRequestPath } from '@/features/setting/apis/get-request-path';
import { getCachedSettings } from '@/features/setting/apis/setting.cached';
import dayjs from '@/libs/dayjs';
import { getAppUrl, toJsonLdScript } from '@/libs/seo';
import type { TPublicPost } from '@/modules/page-builder/contracts';
import { getCachedPublicPost } from '@/modules/page-builder/ui/apis/public.cached';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import { TranslationNotice } from '@/modules/page-builder/ui/components/translation-notice';
import { PublicBreadcrumb } from '@/modules/page-builder/ui/components/public-breadcrumb';
import { getPublicTrail } from '@/modules/page-builder/ui/public-trail';
import { followRedirect } from '@/modules/page-builder/ui/follow-redirect';
import { localizeLinks } from '@/modules/page-builder/ui/localize-links';
import { toMetadata } from '@/modules/page-builder/ui/seo-metadata';
import { formatDay, PostCards } from '@/modules/page-builder/ui/components/render/content';

type TProps = { params: Promise<{ slug: string }> };

// Shared by the metadata and the page, so one visit asks the API once
const loadPost = cache(async (slug: string) => getCachedPublicPost(slug, await getChosenLocale()));

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
	const post = await loadPost((await params).slug);
	if (!post) return {};

	const metadata = toMetadata(post, await getDefaultLocale(), post.cover_url);

	return { ...metadata, openGraph: { ...metadata.openGraph, type: 'article', publishedTime: isoTime(post.published_at) } };
}

/** The stored times are UTC without saying so */
const isoTime = (value: string | null) => (value ? dayjs.utc(value).toISOString() : undefined);

/** `Article` structured data, so search results can show the headline, picture and date */
function articleJsonLd(post: TPublicPost, siteName: string) {
	const appUrl = getAppUrl();
	const url = `${appUrl}${post.path}`;
	const site = { '@type': 'Organization', name: siteName, url: appUrl };

	return {
		'@context': 'https://schema.org',
		'@type': 'Article',
		headline: post.title,
		description: post.seo?.meta_description || post.seo_description || undefined,
		image: post.cover_url ? [new URL(post.cover_url, appUrl).toString()] : undefined,
		datePublished: isoTime(post.published_at),
		dateModified: isoTime(post.updated_at),
		inLanguage: post.locale,
		articleSection: post.category?.name,
		keywords: post.seo?.keywords || undefined,
		author: site,
		publisher: site,
		mainEntityOfPage: { '@type': 'WebPage', '@id': url },
	};
}

export default async function PublicPostPage({ params }: TProps) {
	const { slug } = await params;
	const post = await loadPost(slug);
	if (!post) {
		// The address may have been moved
		await followRedirect(`/posts/${slug}`);
		notFound();
	}
	// The version in the visitor's language lives elsewhere
	const requested = await getRequestPath();
	if (requested && requested !== post.path) redirect(post.path);

	const [{ data: settings }, localize] = await Promise.all([getCachedSettings(), getLocalizer()]);
	const en = post.locale === 'en';
	const trail = await getPublicTrail(post);

	return (
		<article>
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLdScript(articleJsonLd(post, settings.app_name)) }} />
			<TranslationNotice pageLocale={post.locale} kind="post" />
			<PublicBreadcrumb trail={trail} currentPath={post.path} />
			<header className="mx-auto w-full max-w-3xl px-4 pt-12 text-center">
				<p className="text-muted-foreground text-sm">
					{post.category && (
						<>
							<Link href={localize(`/posts?category=${encodeURIComponent(post.category.slug)}`)} className="hover:underline">
								{post.category.name}
							</Link>
							{' · '}
						</>
					)}
					{post.published_at && formatDay(post.published_at, post.locale)}
				</p>
				<h1 className="mt-2 text-3xl font-bold sm:text-4xl">{post.title}</h1>
				{post.cover_url && (
					// eslint-disable-next-line @next/next/no-img-element -- the file may live on any storage host
					<img src={post.cover_url} alt="" className="mt-8 aspect-video w-full rounded-lg object-cover" />
				)}
			</header>

			<PageRenderer document={localizeLinks(post.document, localize)} data={post.blocks} />

			{/* A related-posts block in the document takes the place of this fixed list */}
			{post.related.length > 0 && !post.document.sections.some((section) => section.block?.type === 'related-posts') && (
				<aside className="@container mx-auto w-full max-w-7xl border-t px-4 py-12">
					<h2 className="mb-6 text-xl font-semibold">{en ? 'Related news' : 'Berita terkait'}</h2>
					<PostCards posts={post.related} />
				</aside>
			)}
		</article>
	);
}
