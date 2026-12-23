import { eq, isNotNull } from 'drizzle-orm';
import { adoptStoredFile } from '@/server/media-index';
import { replaceMediaUsage } from '@/server/media-usage';
import type { TModuleUpgrade } from '@/types/module';
import { COMPANY_SOURCE, logoUsage } from '../server/media-usage';
import { CompaniesTable } from '../server/schema';

/**
 * Version 2: the logo of a company is a file of the media library.
 * A logo stored before is brought into the library (an address that is not one of this app's uploads is left as it is), the
 * company keeps the address that carries the file's id, and the library records that the company uses it.
 * Safe to run again: a logo already in the library only has its usage written again.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const companies = await tx.select({ id: CompaniesTable.id, logo_url: CompaniesTable.logo_url }).from(CompaniesTable).where(isNotNull(CompaniesTable.logo_url));

	for (const company of companies) {
		const address = await adoptStoredFile(company.logo_url, tx);
		if (address && address !== company.logo_url) await tx.update(CompaniesTable).set({ logo_url: address }).where(eq(CompaniesTable.id, company.id));
		await replaceMediaUsage({ type: COMPANY_SOURCE, id: company.id }, logoUsage(address ?? company.logo_url), tx);
	}
};

export default upgrade;
