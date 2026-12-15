/**
 * Deletes audit logs older than a number of months, optionally for one kind of record, after
 * writing them to a JSONL file. Nothing is deleted unless `--months` is given, and `--dry-run`
 * only counts. Run it on a schedule if the table grows too large.
 *
 *   npm run db:audit-prune -- --months 24 --entity contact --export contact-logs.jsonl
 *   npm run db:audit-prune -- --months 120 --dry-run
 */
import { createWriteStream } from 'node:fs';
import { once } from 'node:events';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

const BATCH = 5000;

function option(name: string) {
	const index = process.argv.indexOf(`--${name}`);

	return index === -1 ? undefined : (process.argv[index + 1] ?? '');
}

async function main() {
	const months = Number(option('months'));
	if (!Number.isInteger(months) || months < 1) {
		console.error('Give the age to keep, in whole months: --months 24');
		process.exitCode = 1;
		return;
	}
	const entity = option('entity');
	const exportTo = option('export');
	const dryRun = process.argv.includes('--dry-run');

	// Imported after the environment is loaded
	const { and, asc, eq, inArray, lt, sql } = await import('drizzle-orm');
	const { db, poolEnd } = await import('@/server/databases/client');
	const { AuditLogsTable } = await import('@/server/databases/schemas');

	try {
		const before = sql`now() - make_interval(months => ${months})`;
		const where = and(lt(AuditLogsTable.created_at, before), entity ? eq(AuditLogsTable.entity, entity) : undefined);

		const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(AuditLogsTable).where(where);
		console.info(`${total} log(s) older than ${months} month(s)${entity ? ` of ${entity}` : ''}`);
		if (dryRun || !total) return;

		const file = exportTo ? createWriteStream(exportTo, { flags: 'a' }) : null;
		let deleted = 0;
		for (;;) {
			// In batches, so a large table does not hold one long lock
			const rows = await db.select().from(AuditLogsTable).where(where).orderBy(asc(AuditLogsTable.id)).limit(BATCH);
			if (!rows.length) break;

			if (file) for (const row of rows) if (!file.write(`${JSON.stringify(row)}\n`)) await once(file, 'drain');
			await db.delete(AuditLogsTable).where(inArray(AuditLogsTable.id, rows.map((row) => row.id)));
			deleted += rows.length;
		}
		file?.end();
		console.info(`Deleted ${deleted} log(s)${exportTo ? `, written to ${exportTo}` : ''}`);
	} finally {
		await poolEnd();
	}
}

main().catch((error) => {
	console.error('Prune failed:', error);
	process.exitCode = 1;
});
