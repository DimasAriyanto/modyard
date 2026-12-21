import { cache } from 'react';
import type { Metadata, ResolvingMetadata } from 'next';
import { headers } from 'next/headers';
import { permanentRedirect, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { AppLayout } from '@/layouts/app-layout';
import { getCachedSettings } from '@/features/setting/apis/setting.cached';
import { getReadableForeground } from '@/libs/color';
import { REQUEST_PATH_HEADER, localizePath, splitLocalePath } from '@/i18n/config';
import { LocalePathProvider } from '@/providers/locale-path-provider';
import { MODULE_SITE } from '@/modules/_generated/site';
import type { TContentLocale } from '@/contracts';
import type { TSiteColors, TSiteLink } from '@/types/site';

// What a module adds around the public pages; `null` without one
const loadSite = cache(async () => (MODULE_SITE ? MODULE_SITE(await getLocale()) : null));

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
	const metadata = (await loadSite())?.metadata ?? {};
	const { openGraph, twitter } = await parent;

	// Next replaces these objects instead of merging them, so keep what the root layout set
	return {
		...metadata,
		...(metadata.openGraph && { openGraph: { ...openGraph, ...JSON.parse(JSON.stringify(metadata.openGraph)) } }),
		...(metadata.twitter && { twitter: { ...twitter, ...JSON.parse(JSON.stringify(metadata.twitter)) } as Metadata['twitter'] }),
	};
}

/** The colors are validated hex values, so they are safe to put in a style tag */
function colorStyles({ accent, background, foreground, muted }: TSiteColors) {
	const pair = (name: string, hex: string) => (hex ? `--${name}:${hex};--${name}-foreground:${getReadableForeground(hex)};` : '');
	// Backgrounds and text would break the dark theme, so they only apply to the light one
	const light = [pair('accent', accent), background && `--background:${background};`, foreground && `--foreground:${foreground};`, muted && `--muted:${muted};`]
		.filter(Boolean)
		.join('');

	return light && `:root:not(.dark){${light}}`;
}

type TLocalize = (href: string) => string;

const localizeLinks = (links: TSiteLink[], localize: TLocalize): TSiteLink[] =>
	links.map((link) => ({ ...link, href: link.href && localize(link.href), children: localizeLinks(link.children, localize) }));

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const locale = await getLocale();
	const [{ data: settings }, site] = await Promise.all([getCachedSettings(locale as TContentLocale), loadSite()]);
	const styles = site ? colorStyles(site.colors) + (site.style ?? '') : '';
	const defaultLocale = settings.default_content_locale;

	// A language named in the address that is not the one shown has no page of its own: the default
	// language is reached without its prefix, and a language that is switched off not at all
	const asked = splitLocalePath((await headers()).get(REQUEST_PATH_HEADER) ?? '');
	if (asked.locale === defaultLocale) permanentRedirect(asked.path);
	if (asked.locale && asked.locale !== locale) redirect(asked.path);

	const localize: TLocalize = (href) => localizePath(href, locale as TContentLocale, defaultLocale);
	const header = site?.header && { ...site.header, main: localizeLinks(site.header.main, localize), secondary: localizeLinks(site.header.secondary, localize), buttons: site.header.buttons.map((button) => ({ ...button, url: localize(button.url) })) };
	const footer = site?.footer && { ...site.footer, main: localizeLinks(site.footer.main, localize), secondary: localizeLinks(site.footer.secondary, localize) };

	return (
		<NextIntlClientProvider>
			{styles && <style dangerouslySetInnerHTML={{ __html: styles }} />}
			<LocalePathProvider defaultLocale={defaultLocale}>
				<AppLayout settings={settings} header={header} footer={footer} whatsapp={site?.whatsapp}>
					{children}
				</AppLayout>
			</LocalePathProvider>
		</NextIntlClientProvider>
	);
}
