import { z } from 'zod';
import { CONTENT_LOCALES } from '@/i18n/config';

/** Addresses the app uses itself: a redirect from one of them would never be reached, or would lock the admin out */
const OWN_ADDRESSES = ['/gundala-admin', '/api'];

/** How far a visitor is followed along redirects that point at redirects */
export const REDIRECT_MAX_HOPS = 5;

/** The address as it is compared: no trailing slash, lowercase, never empty */
export const normalizePath = (value: string) => {
	const path = value.trim().toLowerCase().replace(/\/+$/, '');

	return path === '' ? '/' : path;
};

const fromPath = z
	.string()
	.max(300)
	.transform(normalizePath)
	.refine((value) => /^\/[^\s?#]+$/.test(value), 'Use an address that starts with / and has no spaces, ? or #')
	.refine((value) => !OWN_ADDRESSES.some((own) => value === own || value.startsWith(`${own}/`)), 'This address is used by the app itself');

/** Where it leads: an address of this site, or a full link to another site */
const toPath = z
	.string()
	.trim()
	.max(500)
	.refine((value) => /^(https?:\/\/\S+|\/(?!\/)\S*)$/i.test(value), 'Use an address that starts with / or a link that starts with http(s)://');

export const redirectSchema = z
	.object({ locale: z.enum(CONTENT_LOCALES), from_path: fromPath, to_path: toPath, permanent: z.boolean() })
	.refine((value) => normalizePath(value.to_path) !== value.from_path, { path: ['to_path'], message: 'It cannot lead to the address it comes from' });
export type TRedirectRequest = z.infer<typeof redirectSchema>;

export type TRedirect = TRedirectRequest & { id: string; is_automatic: boolean; created_at: string; updated_at: string };

export const redirectListQuerySchema = z.object({ search: z.string().trim().max(100).optional() });

/** What a visitor who asked for a missing address is sent to */
export const redirectLookupQuerySchema = z.object({ locale: z.enum(CONTENT_LOCALES), path: z.string().max(400) });
export type TRedirectTarget = { to: string; permanent: boolean; /** `false` for a link to another site */ internal: boolean };
