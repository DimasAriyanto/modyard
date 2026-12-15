import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { DEFAULT_TEMPLATE, makeEnv, makeReadme, nameProblem, parseTemplate, shouldCopy, toTitle } from './lib.js';

const HELP = `create-modyard: start a new project from Modyard

Usage
  npx create-modyard <project-name> [options]

Options
  --preset <name>      Keep only the modules of a preset (for example rental, scheduled-service)
  --template <source>  Where to copy the template from: a folder, or owner/repo[#ref] on GitHub
                       (default: ${DEFAULT_TEMPLATE})
  --no-install         Do not run npm install (the preset is then applied later: see the next steps)
  --no-git             Do not run git init
  --keep-migrations    Keep the migration history of the template instead of making one baseline for this project
  -y, --yes            Do not ask questions; use the options and the defaults
  -h, --help           Show this help
`;

const isWindows = process.platform === 'win32';

function run(command, args, cwd, { quiet = false } = {}) {
	const result = spawnSync(command, args, { cwd, stdio: quiet ? 'ignore' : 'inherit', shell: isWindows });

	return result.status === 0;
}

/** Copies the template into `target`, leaving out what shouldCopy refuses */
function copyTemplate(source, target) {
	const walk = (relative) => {
		for (const entry of fs.readdirSync(path.join(source, relative), { withFileTypes: true })) {
			const next = relative ? `${relative}/${entry.name}` : entry.name;
			if (!shouldCopy(next)) continue;
			if (entry.isDirectory()) {
				fs.mkdirSync(path.join(target, next), { recursive: true });
				walk(next);
			} else if (entry.isFile()) {
				fs.copyFileSync(path.join(source, next), path.join(target, next));
			}
		}
	};
	fs.mkdirSync(target, { recursive: true });
	walk('');
}

/** A GitHub repository, downloaded as a tarball and unpacked with the system `tar` */
async function fetchGithub({ owner, repo, ref }) {
	const url = `https://codeload.github.com/${owner}/${repo}/tar.gz/${ref}`;
	const response = await fetch(url);
	if (!response.ok) throw new Error(`Could not download ${owner}/${repo}#${ref} (HTTP ${response.status}). Is the repository public?`);

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-modyard-'));
	const archive = path.join(dir, 'template.tar.gz');
	fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
	const unpacked = path.join(dir, 'files');
	fs.mkdirSync(unpacked);
	if (!run('tar', ['-xzf', archive, '-C', unpacked, '--strip-components=1'], dir, { quiet: true })) throw new Error('Could not unpack the download. Is `tar` installed?');

	return { dir: unpacked, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

function readPresets(projectDir) {
	const dir = path.join(projectDir, 'presets');
	if (!fs.existsSync(dir)) return [];

	return fs
		.readdirSync(dir)
		.filter((file) => file.endsWith('.json'))
		.map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
}

function renameProject(projectDir, name) {
	const edit = (file, change) => {
		const full = path.join(projectDir, file);
		if (!fs.existsSync(full)) return;
		const json = JSON.parse(fs.readFileSync(full, 'utf8'));
		change(json);
		fs.writeFileSync(full, `${JSON.stringify(json, null, 2)}\n`);
	};
	edit('package.json', (json) => {
		json.name = name;
		json.version = '0.1.0';
	});
	edit('package-lock.json', (json) => {
		json.name = name;
		if (json.packages?.['']) json.packages[''].name = name;
	});
}

async function ask(question, fallback) {
	const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
	const answer = (await rl.question(fallback ? `${question} (${fallback}) ` : `${question} `)).trim();
	rl.close();

	return answer || fallback || '';
}

export async function main(argv) {
	const { values, positionals } = parseArgs({
		args: argv,
		allowPositionals: true,
		options: {
			preset: { type: 'string' },
			template: { type: 'string' },
			'no-install': { type: 'boolean' },
			'no-git': { type: 'boolean' },
			'keep-migrations': { type: 'boolean' },
			yes: { type: 'boolean', short: 'y' },
			help: { type: 'boolean', short: 'h' },
		},
	});
	if (values.help) return console.log(HELP);

	const interactive = !values.yes && process.stdin.isTTY;
	let target = positionals[0];
	if (!target && interactive) target = await ask('Project name:', 'my-app');
	if (!target) throw new Error('Give the project a name: npx create-modyard my-app');

	const targetDir = path.resolve(target);
	const name = path.basename(targetDir);
	const problem = nameProblem(name);
	if (problem) throw new Error(`"${name}": ${problem}`);
	if (fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) throw new Error(`${targetDir} already exists and is not empty`);

	const title = toTitle(name);
	const spec = parseTemplate(values.template ?? DEFAULT_TEMPLATE);
	let source = spec.kind === 'folder' ? { dir: spec.dir, cleanup: () => {} } : null;
	if (spec.kind === 'folder' && !fs.existsSync(path.join(spec.dir, 'package.json'))) throw new Error(`${spec.dir} is not a Modyard template (no package.json)`);

	console.log(`\nCreating ${name} in ${targetDir}`);
	if (!source) {
		console.log(`Downloading ${spec.owner}/${spec.repo}#${spec.ref} ...`);
		source = await fetchGithub(spec);
	}

	try {
		copyTemplate(source.dir, targetDir);
	} finally {
		source.cleanup();
	}

	if (!['package.json', '.env.example', 'scripts/modules.ts'].every((file) => fs.existsSync(path.join(targetDir, file)))) {
		fs.rmSync(targetDir, { recursive: true, force: true });
		throw new Error('That source is not a Modyard template (package.json, .env.example or scripts/modules.ts is missing)');
	}

	// The preset must exist before anything slow runs
	const presets = readPresets(targetDir);
	let preset = values.preset;
	if (!preset && interactive && presets.length) {
		console.log('\nPresets:');
		for (const item of presets) console.log(`  ${item.name.padEnd(20)}${item.description ?? ''}`);
		preset = (await ask('Preset (leave empty to keep every module):', '')) || undefined;
	}
	if (preset && !presets.some((item) => item.name === preset)) {
		fs.rmSync(targetDir, { recursive: true, force: true });
		throw new Error(`Unknown preset "${preset}". Available: ${presets.map((item) => item.name).join(', ') || 'none'}`);
	}

	renameProject(targetDir, name);
	const example = fs.readFileSync(path.join(targetDir, '.env.example'), 'utf8');
	fs.writeFileSync(path.join(targetDir, '.env'), makeEnv(example, title));
	fs.writeFileSync(path.join(targetDir, 'README.md'), makeReadme(title, preset));
	// Where `npx modyard add` gets more modules from later (a folder is only meaningful on this machine, so it is not recorded)
	if (spec.kind === 'github') fs.writeFileSync(path.join(targetDir, '.modyard.json'), `${JSON.stringify({ template: `${spec.owner}/${spec.repo}#${spec.ref}` }, null, 2)}\n`);

	const useGit = !values['no-git'] && run('git', ['--version'], targetDir, { quiet: true });
	if (useGit) run('git', ['init', '-q'], targetDir, { quiet: true });

	const steps = [];
	if (values['no-install']) {
		steps.push('npm install');
		if (preset) steps.push(`npm run preset:apply -- ${preset} --only`);
		if (!values['keep-migrations']) steps.push('npm run db:baseline -- --yes');
	} else {
		console.log('\nInstalling dependencies ...');
		if (!run('npm', ['install'], targetDir)) throw new Error('npm install failed. Fix the problem above, then run it again inside the project');
		if (preset) {
			console.log(`\nApplying the ${preset} preset ...`);
			const applied = spawnSync('npm', ['run', 'preset:apply', '--', preset, '--only'], { cwd: targetDir, encoding: 'utf8', shell: isWindows });
			if (applied.status !== 0) throw new Error(`Applying the preset failed. Run \`npm run preset:apply -- ${preset} --only\` inside the project\n${applied.stdout}${applied.stderr}`);
			// The command's own next steps talk about dropping tables of a database that does not exist yet: show only what it did
			for (const line of applied.stdout.split('\n')) if (/^\d+ module\(s\) wired|^Removed:/.test(line)) console.log(`  ${line}`);
		}
	}

	if (!values['no-install'] && !values['keep-migrations']) {
		console.log('\nCreating the first migration ...');
		const baseline = spawnSync('npm', ['run', 'db:baseline', '--', '--yes'], { cwd: targetDir, encoding: 'utf8', shell: isWindows });
		if (baseline.status !== 0) throw new Error(`Creating the first migration failed. Run \`npm run db:baseline -- --yes\` inside the project\n${baseline.stdout}${baseline.stderr}`);
	}

	if (useGit) {
		run('git', ['add', '-A'], targetDir, { quiet: true });
		if (!run('git', ['commit', '-q', '-m', 'Initial commit from Modyard'], targetDir, { quiet: true })) console.log('\nNote: the first commit was skipped (is git user.name set?).');
	}

	steps.push('Fill in the database in .env', 'npm run db:migrate', 'npm run db:upgrade', 'npm run db:sync-permissions', 'npm run db:seed', 'npm run dev');
	console.log(`\nDone. ${title} is ready.\n\nNext steps:\n  cd ${path.relative(process.cwd(), targetDir) || '.'}\n${steps.map((step) => `  ${step}`).join('\n')}\n`);
}
