import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { planAdd } from './plan.js';
import { DEFAULT_TEMPLATE, openSource } from './source.js';

const HELP = `modyard: add modules to a Modyard project

Usage (run inside the project)
  npx modyard add <module...>     Copy modules, and the modules they need, from the template into the project
  npx modyard list                Show the modules in this project and the ones available to add

Options
  --template <source>  Where the modules come from: a folder, or owner/repo[#ref] on GitHub
                       (default: the template the project was created from, else ${DEFAULT_TEMPLATE})
  -h, --help           Show this help

To start a new project use create-modyard instead.
`;

const isWindows = process.platform === 'win32';

const folders = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name) : []);

function readConfig(dir) {
	const file = path.join(dir, 'module.json');

	return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/** The modules a template has, from its `src/modules` and `module-store`: Map of name -> { dir, config } */
function sourceModules(sourceDir) {
	const found = new Map();
	for (const root of ['module-store', 'src/modules']) {
		for (const name of folders(path.join(sourceDir, root))) {
			const dir = path.join(sourceDir, root, name);
			const config = readConfig(dir);
			if (config) found.set(name, { dir, config, dependsOn: config.dependsOn ?? [] });
		}
	}

	return found;
}

function assertProject(projectDir) {
	const ok = ['package.json', 'scripts/modules.ts', 'src/modules'].every((entry) => fs.existsSync(path.join(projectDir, entry)));
	if (!ok) throw new Error('This folder is not a Modyard project (package.json, scripts/modules.ts or src/modules is missing). Run the command inside the project.');
}

/** The template the project was created from, written by create-modyard */
function projectTemplate(projectDir) {
	const file = path.join(projectDir, '.modyard.json');
	if (!fs.existsSync(file)) return undefined;

	return JSON.parse(fs.readFileSync(file, 'utf8')).template;
}

export function copyFolder(from, to) {
	fs.mkdirSync(to, { recursive: true });
	for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
		if (entry.name === 'node_modules') continue;
		if (entry.isDirectory()) copyFolder(path.join(from, entry.name), path.join(to, entry.name));
		else if (entry.isFile()) fs.copyFileSync(path.join(from, entry.name), path.join(to, entry.name));
	}
}

const defaultRunner = (command, args, cwd) => spawnSync(command, args, { cwd, stdio: 'inherit', shell: isWindows }).status === 0;

/** Copies the modules into `module-store/`, then lets the project's own `module:add` install and wire them up */
export async function addModules({ projectDir, names, template, run = defaultRunner, log = console.log }) {
	assertProject(projectDir);
	if (!names.length) throw new Error('Name the modules to add: npx modyard add <module...>');

	const spec = template ?? projectTemplate(projectDir) ?? DEFAULT_TEMPLATE;
	log(`Reading modules from ${spec} ...`);
	const source = await openSource(spec);

	try {
		const available = sourceModules(source.dir);
		const installed = new Set(folders(path.join(projectDir, 'src', 'modules')));
		const stored = new Set(folders(path.join(projectDir, 'module-store')));
		const plan = planAdd({ requested: names, installed, stored, available });

		if (plan.unknown.length) throw new Error(`Unknown module${plan.unknown.length > 1 ? 's' : ''}: ${plan.unknown.join(', ')}. Available: ${[...available.keys()].sort().join(', ')}`);
		for (const name of plan.alreadyInstalled) log(`${name} is already installed`);

		const toInstall = names.filter((name) => !plan.alreadyInstalled.includes(name));
		if (!toInstall.length) return { copied: [], installed: [] };

		for (const name of plan.toCopy) copyFolder(available.get(name).dir, path.join(projectDir, 'module-store', name));
		if (plan.toCopy.length) log(`Copied: ${plan.toCopy.join(', ')}`);
	} finally {
		source.cleanup();
	}

	const toInstall = names.filter((name) => !fs.existsSync(path.join(projectDir, 'src', 'modules', name)));
	if (!run('npm', ['run', 'module:add', '--', ...toInstall], projectDir)) throw new Error(`module:add failed. The modules are in module-store/: run \`npm run module:add -- ${toInstall.join(' ')}\` after fixing the problem`);

	return { copied: toInstall };
}

async function listModules({ projectDir, template, log = console.log }) {
	assertProject(projectDir);
	const source = await openSource(template ?? projectTemplate(projectDir) ?? DEFAULT_TEMPLATE);

	try {
		const installed = new Set(folders(path.join(projectDir, 'src', 'modules')));
		const row = (name, config) => `  ${name.padEnd(16)}${(config.description ?? '').slice(0, 90)}${config.dependsOn?.length ? ` (needs ${config.dependsOn.join(', ')})` : ''}`;
		const available = sourceModules(source.dir);

		log('Installed:');
		for (const name of [...installed].sort()) log(row(name, available.get(name)?.config ?? readConfig(path.join(projectDir, 'src', 'modules', name)) ?? {}));
		log('\nAvailable to add:');
		const rest = [...available.keys()].filter((name) => !installed.has(name)).sort();
		for (const name of rest) log(row(name, available.get(name).config));
		if (!rest.length) log('  (none)');
	} finally {
		source.cleanup();
	}
}

export async function main(argv) {
	const { values, positionals } = parseArgs({
		args: argv,
		allowPositionals: true,
		options: { template: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
	});
	const [command, ...rest] = positionals;
	if (values.help || !command) return console.log(HELP);

	const projectDir = process.cwd();
	if (command === 'add') {
		await addModules({ projectDir, names: rest, template: values.template });
		return;
	}
	if (command === 'list') return listModules({ projectDir, template: values.template });

	throw new Error(`Unknown command "${command}". Run npx modyard --help`);
}
