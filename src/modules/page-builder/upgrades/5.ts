import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';
import { PAGE_SOURCE } from '../server/media-usage';

/**
 * Version 5: which files a page uses is kept in `media_usage` of the core, with the other modules' usage, in place of
 * `page_media_usage`. Its rows are copied; the old table stays for now and is no longer written.
 * Safe to run again: a row that is already there is left alone.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	await tx.execute(sql`
		INSERT INTO media_usage (source_type, source_id, asset_id, field)
		SELECT ${PAGE_SOURCE}, page_id::text, asset_id, field FROM page_media_usage
		ON CONFLICT DO NOTHING
	`);
};

export default upgrade;
