import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getLocalizer, getPageAlternates } from '@/features/setting/apis/get-localizer';
import { getPublicCollections } from '@/modules/page-builder/ui/apis/content.api';
import { formatDay } from '@/modules/page-builder/ui/components/render/content';
import { Picture } from '@/modules/page-builder/ui/components/render/parts';
import { PublicShell } from '@/modules/page-builder/ui/components/site/public-shell';

export async function generateMetadata(): Promise<Metadata> {
	return { title: (await getContentLocale()) === 'en' ? 'Gallery' : 'Galeri', alternates: await getPageAlternates('/galleries') };
}

export default async function PublicGalleriesPage() {
	const [locale, localize] = await Promise.all([getContentLocale(), getLocalizer()]);
	const collections = await getPublicCollections('albums', locale);
	const en = locale === 'en';

	return (
		<PublicShell title={en ? 'Gallery' : 'Galeri'} intro={en ? 'Pictures from our activities.' : 'Dokumentasi kegiatan kami.'}>
			{collections.length === 0 && <EmptyState title={en ? 'There are no galleries yet.' : 'Belum ada galeri.'} />}
			<div className="grid gap-6 @2xl:grid-cols-2 @5xl:grid-cols-3">
				{collections.map((item) => (
					<article key={item.slug} className="group relative overflow-hidden rounded-lg border">
						{item.items[0] ? (
						<Picture src={item.items[0].url} alt="" className="aspect-video w-full object-cover" />
					) : (
						<div className="bg-muted aspect-video w-full" />
					)}
					<div className="space-y-1 p-4">
							<h2 className="font-semibold">
								{/* The link covers the whole card */}
								<Link href={localize(`/galleries/${item.slug}`)} className="after:absolute after:inset-0 group-hover:underline">
									{item.title}
								</Link>
							</h2>
							{item.subtitle && <p className="text-muted-foreground text-sm">{item.subtitle}</p>}
							<p className="text-muted-foreground text-xs">{[item.activity_date && formatDay(item.activity_date, locale), item.location].filter(Boolean).join(' · ')}</p>
						</div>
					</article>
				))}
			</div>
		</PublicShell>
	);
}
