'use client';

import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building, Building2, Globe, Loader2, Mail, Map, MapPin, MessageCircle, Phone, Quote, RotateCcw, Save, Scale, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { extractMapsEmbedUrl, isEmbeddableMapsUrl, updateSettingSchema, type TSetting, type TUpdateSettingRequest } from '@/contracts';
import { useCanManageSettings, WhatsappFields } from '@/features/setting/components/website';
import { CONTENT_LOCALE_LABELS, ContentLocaleSwitcher } from '@/features/setting/components/tabs/content-locale-switcher';
import { useSettings, useUpdateSettings } from '@/features/setting/hooks/use-setting';
import { toastMutationError } from '@/libs/toast';
import { informationSchema, type TInformation } from '@/modules/page-builder/site-contracts';
import * as siteApi from '@/modules/page-builder/ui/apis/site.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useInformation } from '@/modules/page-builder/ui/hooks/use-site';
import { MediaField } from '@/components/media-field';
import { AreaInput, IconInput, PhoneInput } from './information/inputs';
import { SocialAccounts } from './information/social-accounts';

/** The application settings this screen edits, and no others */
const pick = (settings: TSetting): TUpdateSettingRequest => ({
	app_name: settings.app_name,
	description: settings.description ?? '',
	logo_url: settings.logo_url ?? '',
	contact_email: settings.contact_email ?? '',
	contact_phone: settings.contact_phone ?? '',
	address: settings.address ?? '',
	maps_url: settings.maps_url ?? '',
	social_links: settings.social_links,
	whatsapp_enabled: settings.whatsapp_enabled,
	translations: {
		description: settings.translations.description,
		whatsapp_welcome_message: settings.translations.whatsapp_welcome_message,
		whatsapp_greetings: settings.translations.whatsapp_greetings,
		whatsapp_quick_replies: settings.translations.whatsapp_quick_replies,
	},
});

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
	const id = useId();

	return (
		<section aria-labelledby={id} className="grid gap-5 border-t pt-8 first:border-t-0 first:pt-0">
			<div className="grid gap-1">
				<h2 id={id} className="text-base font-semibold">{title}</h2>
				<p className="text-muted-foreground text-sm">{description}</p>
			</div>
			{children}
		</section>
	);
}

function InformationForm({ initial, settings }: { initial: TInformation; settings: TSetting }) {
	const canManage = useCan('menu.appearance.manage');
	// Name, logo, email, phone and address are application settings, with their own permission
	const canManageSettings = useCanManageSettings();
	const [saved, setSaved] = useState(initial);
	const [values, setValues] = useState(initial);
	// The language of the texts being written; the other fields are the same in every language
	const defaultLocale = settings.default_content_locale;
	const [locale, setLocale] = useState(defaultLocale);
	const translating = locale === defaultLocale ? undefined : locale;
	const saveInformation = useContentMutation('site', (data: TInformation) => siteApi.saveInformation(data));
	const saveSettings = useUpdateSettings();
	const form = useForm<TUpdateSettingRequest>({ resolver: zodResolver(updateSettingSchema), values: pick(settings) });
	const core = useWatch({ control: form.control });
	const { isDirty, errors } = form.formState;

	const informationDirty = JSON.stringify(values) !== JSON.stringify(saved);
	const dirty = informationDirty || isDirty;
	const saving = saveInformation.isPending || saveSettings.isPending;
	const locked = !canManage || saving;
	const coreLocked = !canManageSettings || saving;

	type TTextInformation = Exclude<keyof TInformation, 'taglineTranslations'>;
	const set = (key: TTextInformation, value: string) => setValues((prev) => ({ ...prev, [key]: value }));
	type TTextSetting = 'app_name' | 'description' | 'logo_url' | 'contact_email' | 'contact_phone' | 'address' | 'maps_url';
	const setCore = (key: TTextSetting, value: string) => form.setValue(key, value, { shouldDirty: true });
	const text = (key: TTextSetting) => ({ value: core[key] ?? '', onChange: (value: string) => setCore(key, value), disabled: coreLocked, error: errors[key]?.message });
	const info = (key: TTextInformation) => ({ value: values[key], onChange: (value: string) => set(key, value), disabled: locked });
	const mapsUrl = extractMapsEmbedUrl(core.maps_url ?? '');
	const labelled = (label: string) => `${label} (${CONTENT_LOCALE_LABELS[locale]})`;

	const tagline = translating
		? {
				value: values.taglineTranslations[translating] ?? '',
				placeholder: values.tagline,
				onChange: (value: string) => setValues((prev) => ({ ...prev, taglineTranslations: { ...prev.taglineTranslations, [translating]: value } })),
				disabled: locked,
			}
		: { ...info('tagline'), placeholder: 'A short brand message' };
	const description = translating
		? {
				value: core.translations?.description?.[translating] ?? '',
				placeholder: core.description ?? '',
				onChange: (value: string) => form.setValue(`translations.description.${translating}`, value, { shouldDirty: true }),
				disabled: coreLocked,
			}
		: { ...text('description'), placeholder: 'A short description' };

	const submit = async () => {
		const parsed = informationSchema.safeParse(values);
		if (!parsed.success) return toast.error(parsed.error.issues[0].message);

		const run = async (settingsValues: TUpdateSettingRequest | null) => {
			try {
				if (settingsValues) {
					const { data } = await saveSettings.mutateAsync(settingsValues);
					form.reset(pick(data));
				}
				if (informationDirty) {
					const { data } = await saveInformation.mutateAsync(parsed.data);
					setSaved(data);
					setValues(data);
				}
				toast.success('Information saved');
			} catch (error) {
				toastMutationError(error);
			}
		};

		if (!isDirty) return run(null);
		await form.handleSubmit(run, () => toast.error('Check the highlighted fields'))();
	};

	return (
		<Form {...form}>
			<div className="max-w-5xl">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<PageHeader
						breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: 'Information' }]}
						title="Website information"
						description="Identity, contact and social accounts used across your public website."
					/>
					{(canManage || canManageSettings) && (
						<div className="flex gap-2">
							<Button
								type="button"
								variant="outline"
								disabled={!dirty || saving}
								onClick={() => {
									setValues(saved);
									form.reset();
								}}
							>
								<RotateCcw />
								Reset
							</Button>
							<Button type="button" disabled={!dirty || saving} onClick={submit}>
								{saving ? <Loader2 className="animate-spin" /> : <Save />}
								Save changes
							</Button>
						</div>
					)}
				</div>
				<Separator className="mb-6" />
				<p className="text-muted-foreground mb-6 text-sm">
					Name, description, logo, email, first phone number and street address are the business profile, the same values as in Settings.
					{!canManageSettings && ' Changing those needs access to Settings.'}
				</p>

				<div className="mb-6 flex flex-wrap items-center gap-x-3">
					<ContentLocaleSwitcher value={locale} onChange={setLocale} />
					<p className="text-muted-foreground mb-4 text-sm">For the fields marked with a language. Blank ones show the {CONTENT_LOCALE_LABELS[defaultLocale]} text.</p>
				</div>

				<div className="grid gap-10">
					<Section title="Brand identity" description="What represents you on the website and in link previews.">
						<div className="grid gap-5 sm:grid-cols-2">
							<IconInput icon={Building2} label="Brand name" {...text('app_name')} />
							<IconInput icon={Scale} label="Legal name" placeholder="Registered name" {...info('legalName')} />
							<IconInput icon={Quote} label={labelled('Tagline')} className="sm:col-span-2" {...tagline} />
							<AreaInput label={labelled('Description')} rows={4} className="sm:col-span-2" {...description} />
						</div>
						<div className="grid gap-5 md:grid-cols-2">
							<MediaField label="Logo" description="Shown in the header and footer." value={core.logo_url ?? ''} onChange={(url) => setCore('logo_url', url)} disabled={coreLocked} folder="settings" />
							<MediaField label="Favicon" description="The small icon of the browser tab." value={values.faviconUrl} onChange={(url) => set('faviconUrl', url)} disabled={locked} />
						</div>
					</Section>

					<Section title="Contact and address" description="Used on the contact page, the header and the footer.">
						<div className="grid gap-5 sm:grid-cols-2">
							<IconInput icon={Mail} label="Email" type="email" placeholder="info@example.com" {...text('contact_email')} />
							<PhoneInput icon={Phone} label="Phone 1" {...text('contact_phone')} extension={values.phoneExtension} onExtensionChange={(value) => set('phoneExtension', value)} extensionDisabled={locked} />
							<PhoneInput icon={Phone} label="Phone 2" {...info('phone2')} extension={values.phone2Extension} onExtensionChange={(value) => set('phone2Extension', value)} extensionDisabled={locked} />
							<IconInput icon={Smartphone} label="Mobile" type="tel" placeholder="+62 812 0000 0000" {...info('mobile')} />
							<IconInput icon={MessageCircle} label="WhatsApp" type="tel" placeholder="Left blank: phone 1" {...info('whatsapp')} />
							<AreaInput label="Street address" placeholder="Street, number and details" className="sm:col-span-2" {...text('address')} />
							<IconInput icon={Building} label="City" {...info('city')} />
							<IconInput icon={Map} label="Province" {...info('province')} />
							<IconInput icon={MapPin} label="Postal code" inputMode="numeric" {...info('postalCode')} />
							<IconInput icon={Globe} label="Country" {...info('country')} />
							<div className="grid gap-2 sm:col-span-2">
								<IconInput icon={Map} label="Maps embed URL" placeholder="https://www.google.com/maps/embed?pb=..." {...text('maps_url')} />
								<p className="text-muted-foreground text-xs">In Google Maps choose Share, then Embed a map, and paste the code or its address here.</p>
								{mapsUrl &&
									(isEmbeddableMapsUrl(mapsUrl) ? (
										<iframe src={mapsUrl} title="Map preview" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-48 w-full rounded-md border" />
									) : (
										<p className="text-destructive text-xs">This is not an embed address, so no map shows in the footer.</p>
									))}
							</div>
						</div>
					</Section>

					<Section title="Social accounts" description="Official accounts. The Theme decides whether the footer shows them.">
						<SocialAccounts value={(core.social_links ?? []) as NonNullable<TUpdateSettingRequest['social_links']>} onChange={(links) => form.setValue('social_links', links, { shouldDirty: true })} disabled={coreLocked} />
					</Section>

					<Section title="WhatsApp button" description="The floating chat button of the public website.">
						<WhatsappFields form={form} disabled={coreLocked} locale={locale} />
					</Section>
				</div>
			</div>
		</Form>
	);
}

export function InformationSettings() {
	const information = useInformation();
	const settings = useSettings();

	if (information.data && settings.data) return <InformationForm initial={information.data.data} settings={settings.data.data} />;
	if (information.isError || settings.isError) return <p className="text-muted-foreground text-sm">The information could not be loaded.</p>;

	return <Skeleton className="h-96 w-full" />;
}
