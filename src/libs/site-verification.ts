import type { Metadata } from 'next';

type TVerificationSettings = {
	google_site_verification?: string | null;
	bing_site_verification?: string | null;
	yandex_site_verification?: string | null;
	pinterest_site_verification?: string | null;
};

/** The meta tags with which search engines and Pinterest confirm that the site is ours. `undefined` when none is set */
export function verificationOf(settings: TVerificationSettings): Metadata['verification'] {
	const other: Record<string, string> = {};
	if (settings.bing_site_verification) other['msvalidate.01'] = settings.bing_site_verification;
	if (settings.pinterest_site_verification) other['p:domain_verify'] = settings.pinterest_site_verification;

	const verification = {
		...(settings.google_site_verification && { google: settings.google_site_verification }),
		...(settings.yandex_site_verification && { yandex: settings.yandex_site_verification }),
		...(Object.keys(other).length > 0 && { other }),
	};

	return Object.keys(verification).length > 0 ? verification : undefined;
}
