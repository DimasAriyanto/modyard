'use client';

import { useId, useState } from 'react';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import type { TContentLocale } from '@/contracts';
import { CONTENT_LOCALE_LABELS, ContentLocaleSwitcher } from '@/features/setting/components/tabs/content-locale-switcher';
import { useCanManageSettings } from '@/features/setting/components/website';
import { useSettings, useUpdateSettings } from '@/features/setting/hooks/use-setting';
import { toastMutationError } from '@/libs/toast';
import { cn } from '@/libs/utils';
import { SITE_FONTS, SITE_FONT_KEYS, fontStack, type TSiteFont } from '@/libs/site-fonts';
import { BUTTON_SHAPES, FOOTER_LAYOUTS, HEADER_LAYOUTS, SITE_SPACINGS, themeSchema, type TTheme } from '@/modules/page-builder/site-contracts';
import * as siteApi from '@/modules/page-builder/ui/apis/site.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useTheme } from '@/modules/page-builder/ui/hooks/use-site';
import { ColorFields, isColor, type TThemeColors } from './theme/color-fields';
import { HeaderButtons } from './theme/header-buttons';
import { FooterSchematic, HeaderSchematic } from './theme/schematics';

const HEADER_INFO: Record<TTheme['headerLayout'], [string, string]> = {
	classic: ['Classic', 'Name on the left with the navigation on the right.'],
	stacked: ['Stacked', 'An information bar above the name and navigation.'],
	centered: ['Centered', 'Name and tagline, with the navigation centered on its own row.'],
	actions: ['With actions', 'Navigation, name in the middle and actions in one row.'],
};
const FOOTER_INFO: Record<TTheme['footerLayout'], [string, string]> = {
	columns: ['Classic', 'Identity and links in several columns.'],
	compact: ['Compact', 'A short arrangement of identity and links.'],
	centered: ['Centered', 'Everything centered under the name.'],
};

const FONT_INFO = Object.fromEntries(SITE_FONT_KEYS.map((key) => [key, [SITE_FONTS[key].label, SITE_FONTS[key].kind === 'serif' ? 'With small strokes at the ends of letters. Warm and traditional.' : 'Clean letters without strokes. Modern and easy to read.']])) as Record<TSiteFont, [string, string]>;
const SHAPE_INFO: Record<TTheme['buttonShape'], [string, string]> = {
	square: ['Square', 'Sharp corners.'],
	rounded: ['Rounded', 'Softly rounded corners. The usual look.'],
	pill: ['Pill', 'Fully rounded ends.'],
};
const SPACING_INFO: Record<TTheme['spacing'], [string, string]> = {
	compact: ['Compact', 'Less space between the parts of a page.'],
	normal: ['Normal', 'The usual space between the parts of a page.'],
	airy: ['Airy', 'More space between the parts of a page.'],
};
// Spelled out because Tailwind only sees class names that appear literally in the source
const SHAPE_CLASSES = { square: 'rounded-none', rounded: 'rounded-md', pill: 'rounded-full' };
const SPACING_GAPS = { compact: 'gap-1', normal: 'gap-2', airy: 'gap-3.5' };

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
	const id = useId();

	return (
		<section aria-labelledby={id} className="grid gap-5 border-t pt-4 first:border-t-0 first:pt-0">
			<div className="grid gap-1">
				<h2 id={id} className="text-base font-semibold">{title}</h2>
				<p className="text-muted-foreground text-sm">{description}</p>
			</div>
			{children}
		</section>
	);
}

function LayoutChoice<T extends string>({ legend, values, info, value, onChange, disabled, preview }: { legend: string; values: readonly T[]; info: Record<T, [string, string]>; value: T; onChange: (value: T) => void; disabled: boolean; preview: (value: T) => React.ReactNode }) {
	const id = useId();

	return (
		<div className="grid gap-3">
			<p id={id} className="text-sm font-medium">{legend}</p>
			<RadioGroup aria-labelledby={id} value={value} onValueChange={(next) => onChange(next as T)} disabled={disabled} className="grid gap-3 md:grid-cols-2">
				{values.map((option) => (
					<label key={option} className={cn('flex h-full flex-col gap-3 rounded-lg border p-3', !disabled && 'cursor-pointer', value === option && 'border-primary bg-primary/5')}>
						{preview(option)}
						<span className="flex items-start gap-3">
							<span className="flex-1">
								<span className="block text-sm font-medium">{info[option][0]}</span>
								<span className="text-muted-foreground block text-xs">{info[option][1]}</span>
							</span>
							<RadioGroupItem value={option} aria-label={info[option][0]} />
						</span>
					</label>
				))}
			</RadioGroup>
		</div>
	);
}

function SwitchItem({ title, description, checked, onChange, disabled, children }: { title: string; description: string; checked: boolean; onChange: (checked: boolean) => void; disabled: boolean; children?: React.ReactNode }) {
	const id = useId();

	return (
		<div className="grid gap-3 p-4">
			<div className="flex items-center justify-between gap-4">
				<div>
					<Label htmlFor={id}>{title}</Label>
					<p className="text-muted-foreground mt-1 text-sm">{description}</p>
				</div>
				<Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
			</div>
			{children}
		</div>
	);
}

function ThemeForm({ initial, initialPrimary, defaultLocale }: { initial: TTheme; initialPrimary: string; defaultLocale: TContentLocale }) {
	const [locale, setLocale] = useState(defaultLocale);
	const translating = locale === defaultLocale ? undefined : locale;
	const canManage = useCan('menu.appearance.manage');
	// The primary color is an application setting, with its own permission
	const canManagePrimary = useCanManageSettings();
	const [saved, setSaved] = useState({ theme: initial, primary: initialPrimary });
	const [theme, setTheme] = useState(initial);
	const [primary, setPrimary] = useState(initialPrimary);
	const saveTheme = useContentMutation('site', (data: TTheme) => siteApi.saveTheme(data));
	const savePrimary = useUpdateSettings();
	const themeDirty = JSON.stringify(theme) !== JSON.stringify(saved.theme);
	const primaryDirty = primary !== saved.primary;
	const dirty = themeDirty || primaryDirty;
	const saving = saveTheme.isPending || savePrimary.isPending;
	const colors: TThemeColors = { primary, ...theme.colors };
	const set = <K extends keyof TTheme>(key: K, value: TTheme[K]) => setTheme((prev) => ({ ...prev, [key]: value }));
	const setColor = (key: keyof TThemeColors, value: string) => {
		if (key === 'primary') return setPrimary(value);
		setTheme((prev) => ({ ...prev, colors: { ...prev.colors, [key]: value } }));
	};

	const submit = async () => {
		const parsed = themeSchema.safeParse(theme);
		if (!parsed.success) return toast.error(parsed.error.issues[0].message);

		try {
			if (primaryDirty) {
				await savePrimary.mutateAsync({ primary_color: primary });
				setSaved((prev) => ({ ...prev, primary }));
			}
			if (themeDirty) {
				const { data } = await saveTheme.mutateAsync(parsed.data);
				setSaved((prev) => ({ ...prev, theme: data }));
				setTheme(data);
			}
			toast.success('Theme saved');
		} catch (error) {
			toastMutationError(error);
		}
	};

	return (
		<>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<PageHeader
					breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: 'Theme' }]}
					title="Theme"
					description="Colors and layout of your public website."
				/>
				{(canManage || canManagePrimary) && (
					<div className="flex gap-2">
						<Button
							type="button"
							variant="outline"
							disabled={!dirty || saving}
							onClick={() => {
								setTheme(saved.theme);
								setPrimary(saved.primary);
							}}
						>
							<RotateCcw />
							Reset
						</Button>
						<Button type="button" disabled={!dirty || saving || !Object.values(colors).every(isColor)} onClick={submit}>
							{saving ? <Loader2 className="animate-spin" /> : <Save />}
							Save changes
						</Button>
					</div>
				)}
			</div>
			<Separator className="mb-6" />
			<div className="mb-6 flex flex-wrap items-center gap-x-3">
				<ContentLocaleSwitcher value={locale} onChange={setLocale} />
				<p className="text-muted-foreground mb-4 text-sm">For the button labels and the copyright text. Blank ones show the {CONTENT_LOCALE_LABELS[defaultLocale]} text.</p>
			</div>

			<div className="grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
				<div className="grid min-w-0 gap-8">
					<Section title="Colors" description="Leave a color blank to keep the default. Primary is also the color of the admin; the other four change the light mode of the public website.">
						<ColorFields value={colors} onChange={setColor} disabled={(key) => saving || !(key === 'primary' ? canManagePrimary : canManage)} />
						{!canManagePrimary && <p className="text-muted-foreground text-xs">Changing the primary color needs access to Settings.</p>}
					</Section>

					<Section title="Look" description="The font, the shape of buttons and the space between the parts of a page, for the whole public website.">
						<LayoutChoice
							legend="Font"
							values={SITE_FONT_KEYS}
							info={FONT_INFO}
							value={theme.font}
							onChange={(value) => set('font', value)}
							disabled={!canManage}
							preview={(value) => (
								<span className="bg-muted/40 block rounded-md border px-3 py-2" style={{ fontFamily: fontStack(value) }}>
									<span className="block text-2xl leading-none font-semibold">Aa</span>
									<span className="text-muted-foreground block text-sm">The quick brown fox jumps over the lazy dog</span>
								</span>
							)}
						/>
						<LayoutChoice
							legend="Buttons"
							values={BUTTON_SHAPES}
							info={SHAPE_INFO}
							value={theme.buttonShape}
							onChange={(value) => set('buttonShape', value)}
							disabled={!canManage}
							preview={(value) => (
								<span className="bg-muted/40 flex items-center gap-2 rounded-md border px-3 py-3">
									<span className={cn('bg-primary text-primary-foreground inline-block px-4 py-1.5 text-sm font-medium', SHAPE_CLASSES[value])}>Button</span>
									<span className={cn('inline-block border border-current px-4 py-1.5 text-sm font-medium', SHAPE_CLASSES[value])}>Outline</span>
								</span>
							)}
						/>
						<LayoutChoice
							legend="Space between parts of a page"
							values={SITE_SPACINGS}
							info={SPACING_INFO}
							value={theme.spacing}
							onChange={(value) => set('spacing', value)}
							disabled={!canManage}
							preview={(value) => (
								<span className={cn('bg-muted/40 flex flex-col rounded-md border p-2', SPACING_GAPS[value])}>
									{[0, 1, 2].map((part) => (
										<span key={part} className="bg-muted block h-3 rounded-sm" />
									))}
								</span>
							)}
						/>
					</Section>

					<Section title="Header" description="The arrangement of the header and how the navigation behaves.">
						<LayoutChoice
							legend="Header layout"
							values={HEADER_LAYOUTS}
							info={HEADER_INFO}
							value={theme.headerLayout}
							onChange={(value) => set('headerLayout', value)}
							disabled={!canManage}
							preview={(value) => <HeaderSchematic layout={value} actions={theme.headerButtons.length} />}
						/>
						<div className="divide-y rounded-lg border">
							<SwitchItem title="Mega menu" description="Show nested navigation in a wider panel." checked={theme.megaMenu} onChange={(value) => set('megaMenu', value)} disabled={!canManage} />
							<SwitchItem title="Sticky header" description="Keep the header at the top while the page scrolls." checked={theme.stickyHeader} onChange={(value) => set('stickyHeader', value)} disabled={!canManage} />
						</div>
						<HeaderButtons value={theme.headerButtons} onChange={(value) => set('headerButtons', value)} disabled={!canManage} translating={translating} />
					</Section>

					<Section title="Footer" description="The arrangement of the footer of the public website.">
						<LayoutChoice
							legend="Footer layout"
							values={FOOTER_LAYOUTS}
							info={FOOTER_INFO}
							value={theme.footerLayout}
							onChange={(value) => set('footerLayout', value)}
							disabled={!canManage}
							preview={(value) => <FooterSchematic layout={value} options={theme} />}
						/>

						{theme.showFooterMenu && (
							<div className="grid gap-2">
								<p className="text-sm font-medium">Menu columns</p>
								<p className="text-muted-foreground text-sm">Spreads the footer menu over up to four columns.</p>
								<div className="grid grid-cols-4 overflow-hidden rounded-md border">
									{[1, 2, 3, 4].map((count) => (
										<Button variant={null} size={null}
											key={count}
											type="button"
											aria-pressed={theme.footerMenuColumns === count}
											aria-label={`${count} menu columns`}
											disabled={!canManage}
											onClick={() => set('footerMenuColumns', count)}
											className={cn('h-9 border-l text-sm first:border-l-0', theme.footerMenuColumns === count ? 'bg-accent font-semibold' : 'hover:bg-accent/50')}
										>
											{count}
										</Button>
									))}
								</div>
							</div>
						)}

						<div className="divide-y rounded-lg border">
							<SwitchItem title="Breadcrumb" description="A trail such as Home › Services › Pricing above pages and posts, built from the header menu." checked={theme.showBreadcrumb} onChange={(value) => set('showBreadcrumb', value)} disabled={!canManage} />
							<SwitchItem title="Footer menu" description="Show the footer menu on the public website." checked={theme.showFooterMenu} onChange={(value) => set('showFooterMenu', value)} disabled={!canManage} />
							<SwitchItem title="Location map" description="The map of the Maps embed URL in Information." checked={theme.showFooterMap} onChange={(value) => set('showFooterMap', value)} disabled={!canManage} />
							<SwitchItem title="Social media" description="Icons of the social accounts in Information." checked={theme.showSocialLinks} onChange={(value) => set('showSocialLinks', value)} disabled={!canManage} />
							<SwitchItem title="Copyright" description="A copyright line at the very bottom of the footer." checked={theme.showCopyright} onChange={(value) => set('showCopyright', value)} disabled={!canManage}>
								{theme.showCopyright && (
									<div className="flex items-center gap-2">
										<span className="text-muted-foreground text-sm" aria-hidden="true">©</span>
										<Input
											aria-label={translating ? `Copyright text (${CONTENT_LOCALE_LABELS[translating]})` : 'Copyright text'}
											maxLength={200}
											placeholder={(translating && theme.copyrightText) || 'Left blank: year, website name. All rights reserved.'}
											value={translating ? (theme.copyrightTranslations[translating] ?? '') : theme.copyrightText}
											onChange={(e) => (translating ? set('copyrightTranslations', { ...theme.copyrightTranslations, [translating]: e.target.value }) : set('copyrightText', e.target.value))}
											disabled={!canManage}
										/>
									</div>
								)}
							</SwitchItem>
						</div>
					</Section>
				</div>

				<aside className="grid content-start gap-3 xl:sticky xl:top-20">
					<div className="grid gap-1">
						<h2 className="text-base font-semibold">Structure preview</h2>
						<p className="text-muted-foreground text-sm">Header, content area and footer.</p>
					</div>
					<div className="bg-muted/30 rounded-md border p-3">
						<div className="bg-background overflow-hidden rounded-sm border shadow-xs">
							<HeaderSchematic layout={theme.headerLayout} actions={theme.headerButtons.length} className="rounded-none border-0 border-b" />
							<div aria-hidden="true" className="grid min-h-56 content-start gap-5 p-5">
								<div className="grid gap-2">
									<span className="bg-foreground/70 h-3 w-2/5 rounded-full" />
									<span className="bg-foreground/25 h-2 w-4/5 rounded-full" />
									<span className="bg-foreground/20 h-2 w-3/5 rounded-full" />
								</div>
								<div className="grid grid-cols-2 gap-3">
									<span className="bg-muted h-16 rounded-sm border" />
									<span className="bg-muted h-16 rounded-sm border" />
								</div>
								<span className="bg-muted h-12 rounded-sm border" />
							</div>
							<FooterSchematic layout={theme.footerLayout} options={theme} className="rounded-none border-0 border-t" />
						</div>
					</div>
					<div className="flex flex-wrap gap-2">
						<Badge variant="outline">{HEADER_INFO[theme.headerLayout][0]} header</Badge>
						<Badge variant="secondary">{theme.megaMenu ? 'Mega menu' : 'Plain menu'}</Badge>
						<Badge variant="secondary">{theme.stickyHeader ? 'Sticky header' : 'Static header'}</Badge>
						<Badge variant="secondary">{theme.footerMenuColumns} footer columns</Badge>
					</div>
				</aside>
			</div>
		</>
	);
}

export function ThemeSettings() {
	const theme = useTheme();
	const settings = useSettings();

	if (theme.data && settings.data) return <ThemeForm initial={theme.data.data} initialPrimary={settings.data.data.primary_color ?? ''} defaultLocale={settings.data.data.default_content_locale} />;
	if (theme.isError || settings.isError) return <p className="text-muted-foreground text-sm">The theme could not be loaded.</p>;

	return <Skeleton className="h-96 w-full" />;
}
