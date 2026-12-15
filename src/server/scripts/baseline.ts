/**
 * Replace the migration history with one baseline made from the modules installed now.
 *
 * For a NEW project only, before its database exists: the history of the template carries tables of modules the
 * project left out and data fixes for databases that no longer exist. A database that already ran migrations
 * must keep its history, so never run this on a project that has been deployed.
 *
 * `npm run db:baseline -- --yes`
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const MIGRATIONS = path.resolve('src/server/databases/migrations');

// The first company: documents must belong to one. Same as the template's own history (migration 0026), without old data to move.
const FIRST_COMPANY = `INSERT INTO "companies" ("code", "name") SELECT 'HQ', 'My Company' WHERE NOT EXISTS (SELECT 1 FROM "companies");`;

function main() {
	if (!process.argv.includes('--yes')) {
		console.error(
			'This deletes src/server/databases/migrations and creates one baseline migration from the installed modules.\n' +
				'Only do it in a new project whose database does not exist yet. Run it again with --yes to continue.',
		);
		process.exitCode = 1;
		return;
	}

	// The template itself keeps its history: projects already run on it
	if (JSON.parse(fs.readFileSync('package.json', 'utf8')).name === 'modyard') {
		console.error('This is the Modyard template: its migration history must stay. Run this in a project made from it.');
		process.exitCode = 1;
		return;
	}

	fs.rmSync(MIGRATIONS, { recursive: true, force: true });
	fs.mkdirSync(MIGRATIONS, { recursive: true });

	const generated = spawnSync('npx', ['drizzle-kit', 'generate', '--name', 'baseline'], { stdio: 'inherit', shell: process.platform === 'win32' });
	if (generated.status !== 0) throw new Error('drizzle-kit generate failed');

	const file = fs.readdirSync(MIGRATIONS).find((name) => name.endsWith('_baseline.sql'));
	if (!file) throw new Error('The baseline migration was not created');

	const sql = fs.readFileSync(path.join(MIGRATIONS, file), 'utf8');
	if (sql.includes('CREATE TABLE "companies"')) {
		fs.writeFileSync(path.join(MIGRATIONS, file), `${sql.trimEnd()}\n--> statement-breakpoint\n${FIRST_COMPANY}\n`);
	}

	console.info(`Created ${path.relative(process.cwd(), path.join(MIGRATIONS, file))}. Next: npm run db:migrate, db:upgrade, db:sync-permissions, db:seed`);
}

try {
	main();
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
}
