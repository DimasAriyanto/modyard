import type { Metadata, ResolvingMetadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ContactPageWrapper } from '@/features/setting';
import { getPageAlternates } from '@/features/setting/apis/get-localizer';
import { extendParentSocialMetadata } from '@/libs/seo';

export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
	const t = await getTranslations('contact');
	const title = t('title');
	const alternates = await getPageAlternates('/contact');

	return { title, alternates, ...(await extendParentSocialMetadata(parent, { title, url: String(alternates.canonical) })) };
}

export default function ContactPage() {
	return <ContactPageWrapper />;
}
