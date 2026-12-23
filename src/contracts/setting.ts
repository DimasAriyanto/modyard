import { z } from 'zod';
import { CONTENT_LOCALES, type TContentLocale } from '@/i18n/config';

export { CONTENT_LOCALES, DEFAULT_CONTENT_LOCALE, type TContentLocale, isContentLocale } from '@/i18n/config';

// ============================================
// SETTING KEYS / GROUPS
// ============================================
// Storage is a dynamic key/group/value store (see AppSettingsTable) so new
// settings can be introduced later without a migration. These constants are
// the app-level contract for the settings this template ships with.

export const SETTING_GROUPS = {
	GENERAL: 'general',
	CONTACT: 'contact',
	REGIONAL: 'regional',
	APPEARANCE: 'appearance',
	SEO: 'seo',
} as const;

export type TSettingGroup = (typeof SETTING_GROUPS)[keyof typeof SETTING_GROUPS];

export const SETTING_KEYS = {
	APP_NAME: 'app_name',
	DESCRIPTION: 'description',
	LOGO_URL: 'logo_url',
	CONTACT_EMAIL: 'contact_email',
	CONTACT_PHONE: 'contact_phone',
	ADDRESS: 'address',
	SOCIAL_LINKS: 'social_links',
	MAPS_URL: 'maps_url',
	BUSINESS_HOURS: 'business_hours',
	TIMEZONE: 'timezone',
	LOCALE: 'locale',
	CURRENCY: 'currency',
	CURRENCY_DISPLAY: 'currency_display',
	PRIMARY_COLOR: 'primary_color',
	DEFAULT_CONTENT_LOCALE: 'default_content_locale',
	LANGUAGE_SWITCHER_ENABLED: 'language_switcher_enabled',
	GA_ID: 'ga_id',
	GTM_ID: 'gtm_id',
	GOOGLE_SITE_VERIFICATION: 'google_site_verification',
	BING_SITE_VERIFICATION: 'bing_site_verification',
	YANDEX_SITE_VERIFICATION: 'yandex_site_verification',
	PINTEREST_SITE_VERIFICATION: 'pinterest_site_verification',
	OG_IMAGE_URL: 'og_image_url',
	WHATSAPP_ENABLED: 'whatsapp_enabled',
	WHATSAPP_WELCOME_MESSAGE: 'whatsapp_welcome_message',
	WHATSAPP_GREETINGS: 'whatsapp_greetings',
	WHATSAPP_QUICK_REPLIES: 'whatsapp_quick_replies',
} as const;

export type TSettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

/** Which group each known key belongs to — used when upserting a setting row. */
export const SETTING_KEY_GROUP_MAP: Record<TSettingKey, TSettingGroup> = {
	[SETTING_KEYS.APP_NAME]: SETTING_GROUPS.GENERAL,
	[SETTING_KEYS.DESCRIPTION]: SETTING_GROUPS.GENERAL,
	[SETTING_KEYS.LOGO_URL]: SETTING_GROUPS.GENERAL,
	[SETTING_KEYS.CONTACT_EMAIL]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.CONTACT_PHONE]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.ADDRESS]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.SOCIAL_LINKS]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.MAPS_URL]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.BUSINESS_HOURS]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.TIMEZONE]: SETTING_GROUPS.REGIONAL,
	[SETTING_KEYS.LOCALE]: SETTING_GROUPS.REGIONAL,
	[SETTING_KEYS.CURRENCY]: SETTING_GROUPS.REGIONAL,
	[SETTING_KEYS.CURRENCY_DISPLAY]: SETTING_GROUPS.REGIONAL,
	[SETTING_KEYS.PRIMARY_COLOR]: SETTING_GROUPS.APPEARANCE,
	[SETTING_KEYS.DEFAULT_CONTENT_LOCALE]: SETTING_GROUPS.REGIONAL,
	[SETTING_KEYS.LANGUAGE_SWITCHER_ENABLED]: SETTING_GROUPS.REGIONAL,
	[SETTING_KEYS.GA_ID]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.GTM_ID]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.GOOGLE_SITE_VERIFICATION]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.BING_SITE_VERIFICATION]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.YANDEX_SITE_VERIFICATION]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.PINTEREST_SITE_VERIFICATION]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.OG_IMAGE_URL]: SETTING_GROUPS.SEO,
	[SETTING_KEYS.WHATSAPP_ENABLED]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.WHATSAPP_WELCOME_MESSAGE]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.WHATSAPP_GREETINGS]: SETTING_GROUPS.CONTACT,
	[SETTING_KEYS.WHATSAPP_QUICK_REPLIES]: SETTING_GROUPS.CONTACT,
};

/** Keys that are stored per content locale (see `AppSettingsTable.locale`) instead of a single global row. */
export const TRANSLATABLE_SETTING_KEYS = [
	// Also has a global row: the text of the default language
	SETTING_KEYS.DESCRIPTION,
	SETTING_KEYS.WHATSAPP_WELCOME_MESSAGE,
	SETTING_KEYS.WHATSAPP_GREETINGS,
	SETTING_KEYS.WHATSAPP_QUICK_REPLIES,
] as const satisfies readonly TSettingKey[];

export type TTranslatableSettingKey = (typeof TRANSLATABLE_SETTING_KEYS)[number];

// ============================================
// REQUEST SCHEMAS
// ============================================

export const socialLinkSchema = z.object({
	platform: z.string().min(1),
	url: z.string().min(1),
});

export type TSocialLink = z.infer<typeof socialLinkSchema>;

/** How currency amounts are rendered: the ISO code (e.g. "IDR 1.000.000") or a symbol (e.g. "Rp 1.000.000"). */
export const CURRENCY_DISPLAY_FORMATS = ['code', 'symbol'] as const;

export type TCurrencyDisplayFormat = (typeof CURRENCY_DISPLAY_FORMATS)[number];

export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

export type TWeekday = (typeof WEEKDAYS)[number];

export const businessHourSchema = z.object({
	day: z.enum(WEEKDAYS),
	is_closed: z.boolean(),
	open_time: z.string().optional(),
	close_time: z.string().optional(),
});

export type TBusinessHour = z.infer<typeof businessHourSchema>;

/** Accepts either a raw Maps embed URL or a full `<iframe>` snippet copy-pasted from Google Maps and returns just the URL. */
export function isEmbeddableMapsUrl(url: string): boolean {
	return url.startsWith('https://') && (url.includes('/maps/embed') || url.includes('output=embed'));
}

export function extractMapsEmbedUrl(value: string): string {
	const match = value.match(/src=["']([^"']+)["']/i);
	return (match ? match[1] : value).trim();
}

/**
 * Per-content-locale values for the translatable setting keys — one entry per
 * supported locale, partial (a locale can be left untranslated).
 */
export const settingTranslationsSchema = z.object({
	description: z.partialRecord(z.enum(CONTENT_LOCALES), z.string()).optional(),
	whatsapp_welcome_message: z.record(z.enum(CONTENT_LOCALES), z.string().nullable()).optional(),
	whatsapp_greetings: z.record(z.enum(CONTENT_LOCALES), z.array(z.string())).optional(),
	whatsapp_quick_replies: z.record(z.enum(CONTENT_LOCALES), z.array(z.string())).optional(),
});

export type TSettingTranslations = z.infer<typeof settingTranslationsSchema>;

/**
 * Update settings request schema — a partial patch over the known setting keys.
 * Translatable keys (the WhatsApp texts) are sent via `translations`, not as flat fields.
 */
/** The code a search engine gives to prove the site is ours. It ends up inside a meta tag, so only the characters such codes use are accepted */
const verificationCode = z
	.string()
	.regex(/^[A-Za-z0-9_\-.=:]{0,200}$/, 'Copy just the code, without quotes or tags')
	.optional();

export const updateSettingSchema = z.object({
	app_name: z.string().min(1, 'App name is required').optional(),
	description: z.string().optional(),
	logo_url: z.string().optional(),
	contact_email: z.string().email('Invalid email format').optional().or(z.literal('')),
	contact_phone: z.string().optional(),
	address: z.string().optional(),
	social_links: z.array(socialLinkSchema).optional(),
	maps_url: z.string().optional(),
	business_hours: z.array(businessHourSchema).optional(),
	timezone: z.string().optional(),
	locale: z.string().optional(),
	currency: z.string().optional(),
	currency_display: z.enum(CURRENCY_DISPLAY_FORMATS).optional(),
	primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Must be a valid hex color (e.g. #171717)').optional().or(z.literal('')),
	default_content_locale: z.enum(CONTENT_LOCALES).optional(),
	language_switcher_enabled: z.boolean().optional(),
	ga_id: z.string().regex(/^G-[A-Z0-9]+$/, 'Must be a valid GA4 Measurement ID (e.g. G-XXXXXXXXXX)').optional().or(z.literal('')),
	gtm_id: z.string().regex(/^GTM-[A-Z0-9]+$/, 'Must be a valid GTM Container ID (e.g. GTM-XXXXXXX)').optional().or(z.literal('')),
	google_site_verification: z.string().optional(),
	bing_site_verification: verificationCode,
	yandex_site_verification: verificationCode,
	pinterest_site_verification: verificationCode,
	og_image_url: z.string().optional(),
	whatsapp_enabled: z.boolean().optional(),
	translations: settingTranslationsSchema.optional(),
});

export type TUpdateSettingRequest = z.infer<typeof updateSettingSchema>;

/**
 * For a text kept once for the default language, with optional versions for the others.
 * A language left blank reads the default one.
 */
export function translatedText(
	base: string,
	translations: Partial<Record<TContentLocale, string>> | undefined,
	locale: string,
	defaultLocale: TContentLocale,
): string {
	if (locale === defaultLocale) return base;

	return translations?.[locale as TContentLocale]?.trim() || base;
}

// ============================================
// RESPONSE SCHEMAS
// ============================================

export const settingSchema = z.object({
	app_name: z.string(),
	description: z.string().nullable(),
	logo_url: z.string().nullable(),
	contact_email: z.string().nullable(),
	contact_phone: z.string().nullable(),
	address: z.string().nullable(),
	social_links: z.array(socialLinkSchema),
	maps_url: z.string().nullable(),
	business_hours: z.array(businessHourSchema),
	timezone: z.string(),
	locale: z.string(),
	currency: z.string(),
	currency_display: z.enum(CURRENCY_DISPLAY_FORMATS),
	primary_color: z.string().nullable(),
	default_content_locale: z.enum(CONTENT_LOCALES),
	language_switcher_enabled: z.boolean(),
	ga_id: z.string().nullable(),
	gtm_id: z.string().nullable(),
	google_site_verification: z.string().nullable(),
	bing_site_verification: z.string().nullable(),
	yandex_site_verification: z.string().nullable(),
	pinterest_site_verification: z.string().nullable(),
	og_image_url: z.string().nullable(),
	whatsapp_enabled: z.boolean(),
	whatsapp_welcome_message: z.string().nullable(),
	whatsapp_greetings: z.array(z.string()),
	whatsapp_quick_replies: z.array(z.string()),
	translations: settingTranslationsSchema,
});

export type TSetting = z.infer<typeof settingSchema>;
