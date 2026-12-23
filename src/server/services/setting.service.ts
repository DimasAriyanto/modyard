import { db } from '@/server/databases/client';
import { APP_SETTING_ID, APP_SETTING_SOURCE } from '@/server/media-sources';
import { replaceMediaUsage } from '@/server/media-usage';
import { settingRepository } from '@/server/repositories';
import {
	CONTENT_LOCALES,
	DEFAULT_CONTENT_LOCALE,
	SETTING_KEYS,
	SETTING_KEY_GROUP_MAP,
	TRANSLATABLE_SETTING_KEYS,
	WEEKDAYS,
	extractMapsEmbedUrl,
	isContentLocale,
	translatedText,
	type TBusinessHour,
	type TContentLocale,
	type TSetting,
	type TSettingKey,
	type TTranslatableSettingKey,
	type TUpdateSettingRequest,
} from '@/contracts/setting';

/**
 * Fill in any weekday missing from a partially-configured business hours list (defaulting to
 * open 09:00–18:00), and return all 7 days sorted Monday–Sunday. An empty list — business hours
 * never configured at all — is left as-is so the section can stay hidden on the public page.
 */
function normalizeBusinessHours(rows: TBusinessHour[]): TBusinessHour[] {
	if (rows.length === 0) return rows;
	return WEEKDAYS.map(
		(day) => rows.find((row) => row.day === day) ?? { day, is_closed: false, open_time: '09:00', close_time: '18:00' },
	);
}

const DEFAULTS: TSetting = {
	app_name: process.env.APP_NAME || 'Modyard',
	description: null,
	logo_url: null,
	contact_email: null,
	contact_phone: null,
	address: null,
	social_links: [],
	maps_url: null,
	business_hours: [],
	timezone: 'Asia/Jakarta',
	locale: 'en-US',
	currency: 'IDR',
	currency_display: 'code',
	primary_color: null,
	default_content_locale: isContentLocale(process.env.DEFAULT_CONTENT_LOCALE) ? process.env.DEFAULT_CONTENT_LOCALE : DEFAULT_CONTENT_LOCALE,
	language_switcher_enabled: process.env.LANGUAGE_SWITCHER_ENABLED !== 'false',
	ga_id: null,
	gtm_id: null,
	google_site_verification: null,
	bing_site_verification: null,
	yandex_site_verification: null,
	pinterest_site_verification: null,
	og_image_url: null,
	whatsapp_enabled: true,
	whatsapp_welcome_message: null,
	whatsapp_greetings: [],
	whatsapp_quick_replies: [],
	translations: {
		description: { id: '', en: '' },
		whatsapp_welcome_message: { id: null, en: null },
		whatsapp_greetings: { id: [], en: [] },
		whatsapp_quick_replies: { id: [], en: [] },
	},
};

export class SettingService {
	/**
	 * Get all settings, assembled from key/value rows with defaults for anything not yet set.
	 * Translatable keys (the description and the WhatsApp texts) are
	 * resolved for `contentLocale` — defaulting to the admin-configured default content locale
	 * (Settings > Regional > Default Language, itself defaulting to `DEFAULT_CONTENT_LOCALE` env
	 * var) when omitted — falling back to that same default locale, then to defaults. The full
	 * `translations` bundle is always returned too, for the admin form to edit every locale at
	 * once.
	 */
	async getSettings(contentLocale?: TContentLocale): Promise<TSetting> {
		const rows = await settingRepository.findAll();
		const byKeyLocale = new Map(rows.map((row) => [`${row.key}:${row.locale}`, row.value]));

		const global = <T>(key: TSettingKey, fallback: T): T => (byKeyLocale.get(`${key}:`) as T | undefined) ?? fallback;

		const defaultContentLocale = global(SETTING_KEYS.DEFAULT_CONTENT_LOCALE, DEFAULTS.default_content_locale);
		const effectiveLocale = contentLocale ?? defaultContentLocale;

		const perLocale = <T>(key: TTranslatableSettingKey, locale: TContentLocale, fallback: T): T =>
			(byKeyLocale.get(`${key}:${locale}`) as T | undefined) ?? fallback;

		const resolved = <T>(key: TTranslatableSettingKey, fallback: T): T =>
			perLocale(key, effectiveLocale, perLocale(key, defaultContentLocale, fallback));

		const allLocales = <T>(key: TTranslatableSettingKey, fallback: T): Record<TContentLocale, T> =>
			Object.fromEntries(CONTENT_LOCALES.map((locale) => [locale, perLocale(key, locale, fallback)])) as Record<TContentLocale, T>;

		const description = global(SETTING_KEYS.DESCRIPTION, DEFAULTS.description);
		const descriptions = allLocales(SETTING_KEYS.DESCRIPTION, '');

		return {
			app_name: global(SETTING_KEYS.APP_NAME, DEFAULTS.app_name),
			description: translatedText(description ?? '', descriptions, effectiveLocale, defaultContentLocale) || null,
			logo_url: global(SETTING_KEYS.LOGO_URL, DEFAULTS.logo_url),
			contact_email: global(SETTING_KEYS.CONTACT_EMAIL, DEFAULTS.contact_email),
			contact_phone: global(SETTING_KEYS.CONTACT_PHONE, DEFAULTS.contact_phone),
			address: global(SETTING_KEYS.ADDRESS, DEFAULTS.address),
			social_links: global(SETTING_KEYS.SOCIAL_LINKS, DEFAULTS.social_links),
			maps_url: global(SETTING_KEYS.MAPS_URL, DEFAULTS.maps_url),
			business_hours: normalizeBusinessHours(global(SETTING_KEYS.BUSINESS_HOURS, DEFAULTS.business_hours)),
			timezone: global(SETTING_KEYS.TIMEZONE, DEFAULTS.timezone),
			locale: global(SETTING_KEYS.LOCALE, DEFAULTS.locale),
			currency: global(SETTING_KEYS.CURRENCY, DEFAULTS.currency),
			currency_display: global(SETTING_KEYS.CURRENCY_DISPLAY, DEFAULTS.currency_display),
			primary_color: global(SETTING_KEYS.PRIMARY_COLOR, DEFAULTS.primary_color) || DEFAULTS.primary_color,
			default_content_locale: defaultContentLocale,
			language_switcher_enabled: global(SETTING_KEYS.LANGUAGE_SWITCHER_ENABLED, DEFAULTS.language_switcher_enabled),
			ga_id: global(SETTING_KEYS.GA_ID, DEFAULTS.ga_id),
			gtm_id: global(SETTING_KEYS.GTM_ID, DEFAULTS.gtm_id),
			google_site_verification: global(SETTING_KEYS.GOOGLE_SITE_VERIFICATION, DEFAULTS.google_site_verification),
			bing_site_verification: global(SETTING_KEYS.BING_SITE_VERIFICATION, DEFAULTS.bing_site_verification),
			yandex_site_verification: global(SETTING_KEYS.YANDEX_SITE_VERIFICATION, DEFAULTS.yandex_site_verification),
			pinterest_site_verification: global(SETTING_KEYS.PINTEREST_SITE_VERIFICATION, DEFAULTS.pinterest_site_verification),
			og_image_url: global(SETTING_KEYS.OG_IMAGE_URL, DEFAULTS.og_image_url),
			whatsapp_enabled: global(SETTING_KEYS.WHATSAPP_ENABLED, DEFAULTS.whatsapp_enabled),
			whatsapp_welcome_message: resolved(SETTING_KEYS.WHATSAPP_WELCOME_MESSAGE, DEFAULTS.whatsapp_welcome_message),
			whatsapp_greetings: resolved(SETTING_KEYS.WHATSAPP_GREETINGS, DEFAULTS.whatsapp_greetings),
			whatsapp_quick_replies: resolved(SETTING_KEYS.WHATSAPP_QUICK_REPLIES, DEFAULTS.whatsapp_quick_replies),
			translations: {
				description: descriptions,
				whatsapp_welcome_message: allLocales(SETTING_KEYS.WHATSAPP_WELCOME_MESSAGE, DEFAULTS.whatsapp_welcome_message),
				whatsapp_greetings: allLocales(SETTING_KEYS.WHATSAPP_GREETINGS, DEFAULTS.whatsapp_greetings),
				whatsapp_quick_replies: allLocales(SETTING_KEYS.WHATSAPP_QUICK_REPLIES, DEFAULTS.whatsapp_quick_replies),
			},
		};
	}

	/**
	 * Cheap, targeted read for `src/i18n/request.ts` — that file resolves the locale for every
	 * single request, so it reads just these two global rows instead of the full `getSettings()`
	 * composition (which loads every setting).
	 */
	async getLanguageConfig(): Promise<{ defaultLocale: TContentLocale; switcherEnabled: boolean }> {
		const [defaultRow, enabledRow] = await Promise.all([
			settingRepository.findByKey(SETTING_KEYS.DEFAULT_CONTENT_LOCALE),
			settingRepository.findByKey(SETTING_KEYS.LANGUAGE_SWITCHER_ENABLED),
		]);
		const rawDefaultLocale = defaultRow?.value as string | undefined;

		return {
			defaultLocale: isContentLocale(rawDefaultLocale) ? rawDefaultLocale : DEFAULTS.default_content_locale,
			switcherEnabled: typeof enabledRow?.value === 'boolean' ? enabledRow.value : DEFAULTS.language_switcher_enabled,
		};
	}

	/** Writes down which files of the media library the logo and the sharing image are, in the transaction that saved them */
	private async recordPictureUsage(executor: Parameters<typeof settingRepository.findByKey>[2]) {
		const found: { url: string; field: string }[] = [];
		for (const field of ['logo_url', 'og_image_url'] as const) {
			const value = (await settingRepository.findByKey(field, '', executor))?.value;
			if (typeof value === 'string' && value) found.push({ url: value, field });
		}

		await replaceMediaUsage({ type: APP_SETTING_SOURCE, id: APP_SETTING_ID }, found, executor);
	}

	/**
	 * Update settings — only the provided keys are upserted, the rest are left untouched.
	 * Non-translatable fields are stored globally (locale ''); `translations` entries are
	 * stored one row per (key, content locale).
	 */
	async updateSettings(data: TUpdateSettingRequest, actorId?: string): Promise<TSetting> {
		const { translations, ...globalFields } = data;
		const entries = Object.entries(globalFields) as [Exclude<keyof TUpdateSettingRequest, 'translations'>, unknown][];

		await db.transaction(async (tx) => {
			for (const [key, value] of entries) {
				if (value === undefined) continue;
				const normalizedValue = key === SETTING_KEYS.MAPS_URL && typeof value === 'string' ? extractMapsEmbedUrl(value) : value;
				await settingRepository.upsert(key, SETTING_KEY_GROUP_MAP[key], normalizedValue, '', actorId, tx);
			}

			if (translations) {
				for (const key of TRANSLATABLE_SETTING_KEYS) {
					const perLocaleValues = translations[key];
					if (!perLocaleValues) continue;

					for (const [locale, value] of Object.entries(perLocaleValues) as [TContentLocale, unknown][]) {
						if (value === undefined) continue;
						await settingRepository.upsert(key, SETTING_KEY_GROUP_MAP[key], value, locale, actorId, tx);
					}
				}
			}

			// Only a change of the pictures can change which files are used
			if (globalFields.logo_url !== undefined || globalFields.og_image_url !== undefined) await this.recordPictureUsage(tx);
		});

		return this.getSettings();
	}
}

export const settingService = new SettingService();
