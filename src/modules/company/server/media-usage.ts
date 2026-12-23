import { inArray } from 'drizzle-orm';
import type { TMediaUsage } from '@/contracts/media';
import { db } from '@/server/databases/client';
import { registerMediaSource } from '@/server/media-usage';
import { CompaniesTable } from './schema';

export const COMPANY_SOURCE = 'company';

/** The logo of a company as the address that `replaceMediaUsage` reads. A logo that is not in the library is ignored there */
export const logoUsage = (logoUrl: string | null | undefined) => (logoUrl ? [{ url: logoUrl, field: 'logo_url' }] : []);

registerMediaSource(COMPANY_SOURCE, async (uses) => {
	const companies = await db.select({ id: CompaniesTable.id, name: CompaniesTable.name }).from(CompaniesTable).where(inArray(CompaniesTable.id, uses.map((use) => use.id)));

	return companies.map((company): TMediaUsage => ({ id: company.id, kind: 'Company', title: company.name, href: '/gundala-admin/d/company', places: ['Logo'] }));
});
