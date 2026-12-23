'use client';

import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { MediaField } from '@/components/media-field';
import { DEFAULT_CONTENT_LOCALE, type TContentLocale, type TSetting, type TUpdateSettingRequest } from '@/contracts';
import { ContentLocaleSwitcher } from './content-locale-switcher';

interface GeneralTabProps {
	form: UseFormReturn<TUpdateSettingRequest>;
	isSaving: boolean;
	settings: TSetting | undefined;
}

export function GeneralTab({ form, isSaving, settings }: GeneralTabProps) {
	const defaultLocale = settings?.default_content_locale ?? DEFAULT_CONTENT_LOCALE;
	const [chosenLocale, setChosenLocale] = useState<TContentLocale>();
	const locale = chosenLocale ?? defaultLocale;
	return (
		<Card>
			<CardContent className="pt-6 space-y-4">
				<FormField control={form.control} name="logo_url" render={({ field }) => (
					<MediaField label="Logo" value={field.value ?? ''} onChange={field.onChange} disabled={isSaving} folder="settings" />
				)} />

				<FormField control={form.control} name="app_name" render={({ field }) => (
					<FormItem>
						<FormLabel>App Name</FormLabel>
						<FormControl><Input {...field} placeholder="My App" disabled={isSaving} /></FormControl>
						<FormMessage />
					</FormItem>
				)} />

				<div>
					<ContentLocaleSwitcher value={locale} onChange={setChosenLocale} />
					<FormField
						key={locale}
						control={form.control}
						name={locale === defaultLocale ? 'description' : `translations.description.${locale}`}
						render={({ field }) => (
							<FormItem>
								<FormLabel>Description</FormLabel>
								<FormControl>
									<Textarea
										{...field}
										value={field.value ?? ''}
										placeholder={locale === defaultLocale ? undefined : (form.getValues('description') ?? '')}
										disabled={isSaving}
										rows={3}
									/>
								</FormControl>
								{locale !== defaultLocale && <p className="text-muted-foreground text-sm">Left blank, visitors read the default language.</p>}
								<FormMessage />
							</FormItem>
						)}
					/>
				</div>
			</CardContent>
		</Card>
	);
}
