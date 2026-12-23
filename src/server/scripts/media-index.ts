/**
 * Brings the pictures that core screens saved before the media library kept track (user photos, the logo, the sharing image)
 * into the library and records where they are used. Safe to run again: what is already known is left as it is.
 */
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
	// Imported after the environment is loaded
	const { indexCoreMedia } = await import('@/server/media-index');
	const { poolEnd } = await import('@/server/databases/client');

	try {
		const { users, settings, adopted } = await indexCoreMedia();
		console.info(`${users} user photo(s) and ${settings} setting picture(s) indexed, ${adopted} file(s) of ours checked against the library`);
	} finally {
		await poolEnd();
	}
}

main().catch((error) => {
	console.error('Indexing failed:', error);
	process.exitCode = 1;
});
