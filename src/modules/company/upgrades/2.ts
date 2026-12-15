import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';

type TSettingRow = { key: string; value: unknown };

/**
 * Version 2: the first company, made from the business details in Settings, so that a project that
 * has worked without companies has one. Everyone gets access to it, and it is their default.
 * Does nothing when a company already exists, so it is harmless to run again.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const [existing] = await tx.execute<{ id: string }>(sql`SELECT id FROM companies LIMIT 1`);
	if (existing) return;

	const rows = await tx.execute<TSettingRow>(sql`
		SELECT key, value FROM app_settings
		WHERE locale = '' AND key IN ('app_name', 'address', 'contact_phone', 'contact_email', 'logo_url', 'currency', 'timezone')
	`);
	const setting = (key: string) => {
		const value = rows.find((row) => row.key === key)?.value;

		return typeof value === 'string' && value.trim() ? value.trim() : null;
	};

	const [company] = await tx.execute<{ id: string }>(sql`
		INSERT INTO companies (code, name, address, phone, email, logo_url, currency, timezone)
		VALUES ('HQ', ${setting('app_name') ?? 'My Company'}, ${setting('address')}, ${setting('contact_phone')}, ${setting('contact_email')},
			${setting('logo_url')}, ${setting('currency')?.toUpperCase().slice(0, 3) ?? null}, ${setting('timezone')?.slice(0, 60) ?? null})
		RETURNING id
	`);

	await tx.execute(sql`INSERT INTO user_companies (user_id, company_id, is_default) SELECT id, ${company.id}, true FROM users`);
};

export default upgrade;
