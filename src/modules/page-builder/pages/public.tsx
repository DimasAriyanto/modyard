import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getChosenLocale } from '@/features/setting/apis/get-chosen-locale';
import { getDefaultLocale, getLocalizer } from '@/features/setting/apis/get-localizer';
import { getRequestPath } from '@/features/setting/apis/get-request-path';
import { getCachedPublicPage } from '@/modules/page-builder/ui/apis/public.cached';
import { followRedirect } from '@/modules/page-builder/ui/follow-redirect';
import { localizeLinks } from '@/modules/page-builder/ui/localize-links';
import { toMetadata } from '@/modules/page-builder/ui/seo-metadata';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';
import { TranslationNotice } from '@/modules/page-builder/ui/components/translation-notice';
import { PublicBreadcrumb } from '@/modules/page-builder/ui/components/public-breadcrumb';
import { getPublicTrail } from '@/modules/page-builder/ui/public-trail';

type TProps = { params: Promise<{ slug: string }> };

// Shared by the metadata and the page, so one visit asks the API once
const loadPage = cache(async (slug: string) => getCachedPublicPage(slug, await getChosenLocale()));

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
	const page = await loadPage((await params).slug);
	if (!page) return {};

	return toMetadata(page, await getDefaultLocale());
}

export default async function PublicPage({ params }: TProps) {
	const { slug } = await params;
	const page = await loadPage(slug);

	if (!page) {
		// The address may have been moved
		await followRedirect(`/${slug}`);
		notFound();
	}
	// The page has one address, in its language: the home page, or the version in the visitor's language, lives elsewhere
	const requested = await getRequestPath();
	if (requested && requested !== page.path) redirect(page.path);

	const trail = await getPublicTrail(page);

	return (
		<>
			<TranslationNotice pageLocale={page.locale} kind="page" />
			<PublicBreadcrumb trail={trail} currentPath={page.path} />
			<PageRenderer document={localizeLinks(page.document, await getLocalizer())} data={page.blocks} />
		</>
	);
}
