import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getLocalizer, getPageAlternates } from '@/features/setting/apis/get-localizer';
import { getPublicCollections } from '@/modules/page-builder/ui/apis/content.api';
import { PublicShell } from '@/modules/page-builder/ui/components/site/public-shell';

export async function generateMetadata(): Promise<Metadata> {
	return { title: (await getContentLocale()) === 'en' ? 'Download Center' : 'Pusat Unduhan', alternates: await getPageAlternates('/downloads') };
}

export default async function PublicDownloadsPage() {
	const [locale, localize] = await Promise.all([getContentLocale(), getLocalizer()]);
	const collections = await getPublicCollections('downloads', locale);
	const en = locale === 'en';

	return (
		<PublicShell title={en ? 'Download Center' : 'Pusat Unduhan'} intro={en ? 'Documents and files to download.' : 'Dokumen dan berkas yang dapat diunduh.'}>
			{collections.length === 0 && <EmptyState title={en ? 'There is nothing to download yet.' : 'Belum ada berkas.'} />}
			<div className="grid gap-6 @2xl:grid-cols-2 @5xl:grid-cols-3">
				{collections.map((item) => (
					<article key={item.slug} className="group relative overflow-hidden rounded-lg border">
						<div className="space-y-1 p-4">
							<h2 className="font-semibold">
								{/* The link covers the whole card */}
								<Link href={localize(`/downloads/${item.slug}`)} className="after:absolute after:inset-0 group-hover:underline">
									{item.title}
								</Link>
							</h2>
							{item.subtitle && <p className="text-muted-foreground text-sm">{item.subtitle}</p>}
							<p className="text-muted-foreground text-xs">{item.items.length} {en ? 'files' : 'berkas'}</p>
						</div>
					</article>
				))}
			</div>
		</PublicShell>
	);
}
