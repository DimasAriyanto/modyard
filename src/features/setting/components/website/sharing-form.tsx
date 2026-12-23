'use client';

import type { TSetting } from '@/contracts';
import { SettingsSection } from './settings-section';
import { SharingFields } from './sharing-fields';

/** The picture shown when a link is shared, and the analytics and search console codes */
export function SharingForm() {
	return (
		<SettingsSection
			pick={(settings: TSetting) => ({
				og_image_url: settings.og_image_url ?? '',
				ga_id: settings.ga_id ?? '',
				gtm_id: settings.gtm_id ?? '',
				google_site_verification: settings.google_site_verification ?? '',
				bing_site_verification: settings.bing_site_verification ?? '',
				yandex_site_verification: settings.yandex_site_verification ?? '',
				pinterest_site_verification: settings.pinterest_site_verification ?? '',
			})}
		>
			{({ form, disabled }) => <SharingFields form={form} isSaving={disabled} />}
		</SettingsSection>
	);
}
