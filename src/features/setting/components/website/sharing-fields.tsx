'use client';

import type { UseFormReturn } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { MediaField } from '@/components/media-field';
import type { TUpdateSettingRequest } from '@/contracts';

interface SharingFieldsProps {
	form: UseFormReturn<TUpdateSettingRequest>;
	isSaving: boolean;
}

export function SharingFields({ form, isSaving }: SharingFieldsProps) {
	return (
		<Card>
			<CardContent className="pt-6 space-y-4">
				<div className="grid gap-2">
					<FormField control={form.control} name="og_image_url" render={({ field }) => (
						<MediaField label="OG Image (Social Share Image)" value={field.value ?? ''} onChange={field.onChange} disabled={isSaving} folder="settings" />
					)} />
					<p className="text-sm text-muted-foreground">
						Shown when a page is shared on WhatsApp, Facebook, X, etc. Recommended size 1200×630. Falls back to the Logo above if left empty.
					</p>
				</div>

				<FormField control={form.control} name="ga_id" render={({ field }) => (
					<FormItem>
						<FormLabel>Google Analytics Measurement ID</FormLabel>
						<FormControl><Input {...field} placeholder="G-XXXXXXXXXX" disabled={isSaving} /></FormControl>
						<p className="text-sm text-muted-foreground">
							From Google Analytics: Admin → Data Streams → your stream → Measurement ID.
						</p>
						<FormMessage />
					</FormItem>
				)} />

				<FormField control={form.control} name="gtm_id" render={({ field }) => (
					<FormItem>
						<FormLabel>Google Tag Manager Container ID</FormLabel>
						<FormControl><Input {...field} placeholder="GTM-XXXXXXX" disabled={isSaving} /></FormControl>
						<p className="text-sm text-muted-foreground">
							From Google Tag Manager: top of the workspace, next to your container name.
						</p>
						<FormMessage />
					</FormItem>
				)} />

				<FormField control={form.control} name="google_site_verification" render={({ field }) => (
					<FormItem>
						<FormLabel>Google Search Console Verification</FormLabel>
						<FormControl><Input {...field} placeholder="content value from the HTML tag verification method" disabled={isSaving} /></FormControl>
						<p className="text-sm text-muted-foreground">
							From Search Console: Settings → Ownership verification → HTML tag → copy just the <code>content</code> value.
						</p>
						<FormMessage />
					</FormItem>
				)} />

				<FormField control={form.control} name="bing_site_verification" render={({ field }) => (
					<FormItem>
						<FormLabel>Bing Webmaster Tools Verification</FormLabel>
						<FormControl><Input {...field} placeholder="content value of the meta tag" disabled={isSaving} /></FormControl>
						<p className="text-sm text-muted-foreground">
							From Bing Webmaster Tools: Add a site → HTML Meta Tag → copy just the <code>content</code> value.
						</p>
						<FormMessage />
					</FormItem>
				)} />

				<FormField control={form.control} name="yandex_site_verification" render={({ field }) => (
					<FormItem>
						<FormLabel>Yandex Webmaster Verification</FormLabel>
						<FormControl><Input {...field} placeholder="content value of the meta tag" disabled={isSaving} /></FormControl>
						<p className="text-sm text-muted-foreground">
							From Yandex Webmaster: Site ownership → Meta tag → copy just the <code>content</code> value.
						</p>
						<FormMessage />
					</FormItem>
				)} />

				<FormField control={form.control} name="pinterest_site_verification" render={({ field }) => (
					<FormItem>
						<FormLabel>Pinterest Verification</FormLabel>
						<FormControl><Input {...field} placeholder="content value of the meta tag" disabled={isSaving} /></FormControl>
						<p className="text-sm text-muted-foreground">
							From Pinterest: Settings → Claimed accounts → Claim website → HTML tag → copy just the <code>content</code> value.
						</p>
						<FormMessage />
					</FormItem>
				)} />
			</CardContent>
		</Card>
	);
}
