import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Where modules come from when `--template` is not given and the project does not say: `owner/repo[#ref]` on GitHub */
export const DEFAULT_TEMPLATE = 'DimasAriyanto/nextjs-hono-postgres-template';

const isWindows = process.platform === 'win32';

/** `owner/repo`, `owner/repo#ref` or a folder (anything that looks like a path) */
export function parseTemplate(spec) {
	if (/^(\.|\/|~|[a-zA-Z]:[\\/])/.test(spec)) return { kind: 'folder', dir: path.resolve(spec) };
	const match = /^([\w.-]+)\/([\w.-]+)(?:#(.+))?$/.exec(spec);
	if (!match) throw new Error(`"${spec}" is not a folder or an owner/repo[#ref] on GitHub`);

	return { kind: 'github', owner: match[1], repo: match[2], ref: match[3] ?? 'master' };
}

/** A folder to read modules from. A GitHub source is downloaded as a tarball and unpacked with the system `tar` */
export async function openSource(spec) {
	const source = parseTemplate(spec);
	if (source.kind === 'folder') {
		if (!fs.existsSync(path.join(source.dir, 'src', 'modules'))) throw new Error(`${source.dir} is not a Modyard template (no src/modules)`);

		return { dir: source.dir, cleanup: () => {} };
	}

	const url = `https://codeload.github.com/${source.owner}/${source.repo}/tar.gz/${source.ref}`;
	const response = await fetch(url);
	if (!response.ok) throw new Error(`Could not download ${source.owner}/${source.repo}#${source.ref} (HTTP ${response.status}). Is the repository public?`);

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'modyard-'));
	const archive = path.join(dir, 'template.tar.gz');
	fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
	const unpacked = path.join(dir, 'files');
	fs.mkdirSync(unpacked);
	const result = spawnSync('tar', ['-xzf', archive, '-C', unpacked, '--strip-components=1'], { stdio: 'ignore', shell: isWindows });
	if (result.status !== 0) throw new Error('Could not unpack the download. Is `tar` installed?');

	return { dir: unpacked, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
