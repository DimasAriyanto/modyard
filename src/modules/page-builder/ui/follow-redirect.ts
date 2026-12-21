import { permanentRedirect, redirect } from 'next/navigation';
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { getLocalizer } from '@/features/setting/apis/get-localizer';
import { getCachedPublicRedirect } from '@/modules/page-builder/ui/apis/public.cached';

/**
 * For a public page that was not found: when an address of that name was moved, sends the visitor on to the new one.
 * Does nothing otherwise, so the page can go on to answer 404. Never returns when it redirects.
 */
export async function followRedirect(path: string) {
	const target = await getCachedPublicRedirect(await getContentLocale(), path);
	if (!target) return;

	// An address of this site is given the visitor's language, a link to another site is left as it is
	const to = target.internal ? (await getLocalizer())(target.to) : target.to;
	if (target.permanent) permanentRedirect(to);
	redirect(to);
}
