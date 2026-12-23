import { inArray } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { UsersTable } from '@/server/databases/schemas/users.schema';
import { registerMediaSource } from '@/server/media-usage';
import type { TMediaUsage } from '@/contracts/media';

/** What the core keeps pictures in: the profile photo of a user, and the settings of the application */
export const USER_SOURCE = 'user';
export const APP_SETTING_SOURCE = 'app-setting';
/** The application settings are one record */
export const APP_SETTING_ID = 'app';

/** The photo of a user as the address that `replaceMediaUsage` reads. A photo that is not in the library is ignored there */
export const avatarUsage = (avatarUrl: string | null | undefined) => (avatarUrl ? [{ url: avatarUrl, field: 'avatar_url' }] : []);

const SETTING_PLACES: Record<string, string> = { logo_url: 'Logo', og_image_url: 'Sharing image' };

registerMediaSource(USER_SOURCE, async (uses) => {
	const users = await db.select({ id: UsersTable.id, name: UsersTable.name, email: UsersTable.email }).from(UsersTable).where(inArray(UsersTable.id, uses.map((use) => use.id)));

	return users.map((user): TMediaUsage => ({ id: user.id, kind: 'User', title: user.name || user.email, href: '/gundala-admin/d/user', places: ['Profile photo'] }));
});

registerMediaSource(APP_SETTING_SOURCE, async (uses) =>
	uses.map((use): TMediaUsage => ({ id: use.id, kind: 'Setting', title: 'Application settings', href: '/gundala-admin/d/settings', places: use.fields.map((field) => SETTING_PLACES[field] ?? field) })),
);
