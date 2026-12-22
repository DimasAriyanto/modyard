/**
 * Gives the files of the media library that were added before hashes existed their hash, by reading them again.
 * Optional: new uploads are hashed already. `--dry` reads and reports without writing.
 * It reads every such file, from this app's public folder or over the network, so a large library takes a while.
 */
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
	// Imported after the environment is loaded
	const { backfillMediaHashes } = await import('@/server/media-hash');
	const { poolEnd } = await import('@/server/databases/client');

	try {
		const dryRun = process.argv.includes('--dry');
		const { found, updated, failed } = await backfillMediaHashes({ dryRun });
		console.info(`${found} file(s) without a hash, ${updated} ${dryRun ? 'could be hashed' : 'hashed'}, ${failed.length} not readable`);
		for (const { name, reason } of failed) console.info(`  ${name}: ${reason}`);
	} finally {
		await poolEnd();
	}
}

main().catch((error) => {
	console.error('Hashing failed:', error);
	process.exitCode = 1;
});
