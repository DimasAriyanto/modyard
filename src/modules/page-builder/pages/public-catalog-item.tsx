import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { formatCurrency } from '@/libs/currency';
import { linkUrl } from '@/modules/page-builder/contracts';
import { getCachedPublicCatalogItem } from '@/modules/page-builder/ui/apis/public.cached';
import { ButtonLink, Picture } from '@/modules/page-builder/ui/components/render/parts';

type TProps = { params: Promise<{ source: string; id: string }>; searchParams: Promise<{ cta?: string; to?: string }> };

// Shared by the metadata and the page, so one visit asks the API once
const loadItem = cache((source: string, id: string) => getCachedPublicCatalogItem(source, id));

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
	const { source, id } = await params;
	const item = await loadItem(source, id);
	if (!item) return {};

	const description = item.description?.replace(/\s+/g, ' ').slice(0, 160) || undefined;

	return { title: item.name, description, openGraph: { title: item.name, description, images: item.image_url ? [item.image_url] : undefined } };
}

/** The button comes from the card that was clicked; the address is checked, as it arrives in a link anyone can edit */
function buttonOf(search: { cta?: string; to?: string }, name: string) {
	const label = search.cta?.trim().slice(0, 100);
	const to = search.to?.trim();
	if (!label || !to || !linkUrl.safeParse(to).success) return null;

	// A form on that page can fill in the item's name
	return { label, url: `${to}${to.includes('?') ? '&' : '?'}item=${encodeURIComponent(name)}` };
}

export default async function PublicCatalogItemPage({ params, searchParams }: TProps) {
	const { source, id } = await params;
	const item = await loadItem(source, id);
	if (!item) notFound();

	const button = buttonOf(await searchParams, item.name);

	return (
		<article className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-12 md:grid-cols-2">
			{item.image_url && <Picture src={item.image_url} alt={item.name} className="w-full rounded-lg object-cover" />}
			<div className={item.image_url ? 'flex flex-col gap-4' : 'flex flex-col gap-4 md:col-span-2'}>
				<h1 className="text-3xl font-bold sm:text-4xl">{item.name}</h1>
				<p className="text-2xl font-semibold">
					{formatCurrency(item.price)}
					{item.unit && <span className="text-muted-foreground text-base font-normal"> / {item.unit}</span>}
				</p>
				{item.description && <p className="text-muted-foreground whitespace-pre-line">{item.description}</p>}
				{button && (
					<div className="pt-2">
						<ButtonLink label={button.label} url={button.url} />
					</div>
				)}
			</div>
		</article>
	);
}
