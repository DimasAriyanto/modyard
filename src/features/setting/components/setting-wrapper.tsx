'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Contact, Globe2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Form } from '@/components/ui/form';
import { PageHeader } from '@/components/page-header';
import { useSettings, useUpdateSettings } from '@/features/setting/hooks/use-setting';
import { setAppCurrency, setAppCurrencyDisplay, setAppLocale, setAppTimezone } from '@/libs/dayjs';
import { updateSettingSchema, type TUpdateSettingRequest } from '@/contracts';
import { ContactTab } from './tabs/contact-tab';
import { GeneralTab } from './tabs/general-tab';
import { RegionalTab } from './tabs/regional-tab';

// ─── Component ────────────────────────────────────────────────────────────────

export function SettingWrapper() {
	const { data: settingsRes, isLoading } = useSettings();
	const settings = settingsRes?.data;

	const updateMutation = useUpdateSettings();

	const form = useForm<TUpdateSettingRequest>({
		resolver: zodResolver(updateSettingSchema),
		// The website settings have screens of their own, so they are neither loaded nor sent here
		defaultValues: {
			app_name: '',
			description: '',
			logo_url: '',
			contact_email: '',
			contact_phone: '',
			address: '',
			business_hours: [],
			timezone: '',
			locale: '',
			currency: '',
			currency_display: 'code',
		},
		values: settings
			? {
				app_name: settings.app_name,
				description: settings.description ?? '',
				translations: { description: settings.translations.description },
				logo_url: settings.logo_url ?? '',
				contact_email: settings.contact_email ?? '',
				contact_phone: settings.contact_phone ?? '',
				address: settings.address ?? '',
				business_hours: settings.business_hours,
				timezone: settings.timezone,
				locale: settings.locale,
				currency: settings.currency,
				currency_display: settings.currency_display,
			}
			: undefined,
	});

	// Reflect the app's configured regional preferences as soon as settings load
	useEffect(() => {
		if (settings?.timezone) setAppTimezone(settings.timezone);
		if (settings?.locale) setAppLocale(settings.locale);
		if (settings?.currency) setAppCurrency(settings.currency);
		if (settings?.currency_display) setAppCurrencyDisplay(settings.currency_display);
	}, [settings?.timezone, settings?.locale, settings?.currency, settings?.currency_display]);

	const onSubmit = async (values: TUpdateSettingRequest) => {
		updateMutation.mutate(values, {
			onSuccess: () => toast.success('Settings updated', { description: 'Your settings have been updated successfully.' }),
			onError: (err) => toast.error('Failed to update settings', { description: err.message }),
		});
	};

	const isSaving = updateMutation.isPending;

	if (isLoading) {
		return (
			<>
				<PageHeader
					breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Settings' }]}
					title="Settings"
				/>
				<div className="space-y-4">
					<Skeleton className="h-9 w-64" />
					<Skeleton className="h-64 w-full" />
				</div>
			</>
		);
	}

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Settings' }]}
				title="Settings"
				description="Your business profile and regional rules. Settings of the public website are under Website."
			/>

			<Form {...form}>
				<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
					<Tabs defaultValue="general">
						<div className="overflow-x-auto pb-1 -mb-1">
							<TabsList className="w-max min-w-full justify-start">
								<TabsTrigger value="general" className="gap-1.5">
									<Building2 className="size-3.5 shrink-0" />
									<span>General</span>
								</TabsTrigger>
								<TabsTrigger value="contact" className="gap-1.5">
									<Contact className="size-3.5 shrink-0" />
									<span>Contact</span>
								</TabsTrigger>
								<TabsTrigger value="regional" className="gap-1.5">
									<Globe2 className="size-3.5 shrink-0" />
									<span>Regional</span>
								</TabsTrigger>
							</TabsList>
						</div>

						<TabsContent value="general">
							<GeneralTab
								form={form}
								isSaving={isSaving}
								settings={settings}
							/>
						</TabsContent>

						<TabsContent value="contact">
							<ContactTab form={form} isSaving={isSaving} />
						</TabsContent>

						<TabsContent value="regional">
							<RegionalTab form={form} isSaving={isSaving} />
						</TabsContent>
					</Tabs>

					<div className="flex justify-end">
						<Button type="submit" size="sm" disabled={isSaving}>
							{isSaving
								? <><Loader2 className="size-4 mr-1.5 animate-spin" />Saving...</>
								: 'Save Changes'
							}
						</Button>
					</div>
				</form>
			</Form>
		</>
	);
}
