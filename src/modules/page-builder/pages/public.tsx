import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getChosenLocale } from '@/features/setting/apis/get-chosen-locale';
import { getDefaultLocale, getLocalizer } from '@/features/setting/apis/get-localizer';
import { getRequestPath } from '@/features/setting/apis/get-request-path';
import { getCachedPublicPage } from '@/modules/page-builder/ui/apis/public.cached';
import { localizeLinks } from '@/modules/page-builder/ui/localize-links';
import { toMetadata } from '@/modules/page-builder/ui/seo-metadata';
import { PageRenderer } from '@/modules/page-builder/ui/components/page-renderer';

type TProps = { params: Promise<{ slug: string }> };

// Shared by the metadata and the page, so one visit asks the API once
const loadPage = cache(async (slug: string) => getCachedPublicPage(slug, await getChosenLocale()));

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
	const page = await loadPage((await params).slug);
	if (!page) return {};

	return toMetadata(page, await getDefaultLocale());
}

export default async function PublicPage({ params }: TProps) {
	const page = await loadPage((await params).slug);

	if (!page) notFound();
	// The page has one address, in its language: the home page, or the version in the visitor's language, lives elsewhere
	const requested = await getRequestPath();
	if (requested && requested !== page.path) redirect(page.path);

	return <PageRenderer document={localizeLinks(page.document, await getLocalizer())} data={page.blocks} />;
}
