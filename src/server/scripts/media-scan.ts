/**
 * Lists the files in the storage that the media library has no record of. It only reads: nothing is added or deleted.
 * Local storage is read from this app's public folder, Supabase from its bucket.
 */
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
	// Imported after the environment is loaded
	const { scanActiveStorage } = await import('@/server/media-scan');
	const { poolEnd } = await import('@/server/databases/client');

	try {
		const result = await scanActiveStorage();
		if (!result) return console.info('This storage cannot list its files, so there is nothing to compare.');

		console.info(`${result.checked} file(s) in storage, ${result.unlisted.length} not in the library`);
		for (const path of result.unlisted) console.info(`  ${path}`);
	} finally {
		await poolEnd();
	}
}

main().catch((error) => {
	console.error('Scan failed:', error);
	process.exitCode = 1;
});
