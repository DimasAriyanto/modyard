import { sql } from 'drizzle-orm';
import type { TModuleUpgrade } from '@/types/module';

/**
 * Version 2: receipt numbers are counted per company, in `document_sequences`.
 * Each company continues after its own highest number of a year (`RCP-2026-0042` -> 42 for 2026),
 * so no number repeats. The old per-year table stays until a later version drops it.
 * Harmless on a database without payments.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	await tx.execute(sql`
		INSERT INTO document_sequences (company_id, doc_type, period, last_number)
		SELECT company_id, 'payment', split_part(number, '-', 2), max(split_part(number, '-', 3)::int)
		FROM payments
		WHERE number ~ '^RCP-[0-9]{4}-[0-9]+$'
		GROUP BY company_id, split_part(number, '-', 2)
		ON CONFLICT (company_id, doc_type, period)
		DO UPDATE SET last_number = GREATEST(document_sequences.last_number, EXCLUDED.last_number)
	`);
};

export default upgrade;
