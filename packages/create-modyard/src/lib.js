import crypto from 'node:crypto';
import path from 'node:path';

/** Where the template comes from when `--template` is not given: `owner/repo` or `owner/repo#ref` on GitHub */
export const DEFAULT_TEMPLATE = 'DimasAriyanto/nextjs-hono-postgres-template';

// Left out of the new project: dependencies and build output, local files, and things that belong to the template itself
const SKIP_ANYWHERE = new Set(['node_modules', '.next', '.git']);
const SKIP_TOP_LEVEL = new Set(['reference', '.claude', 'packages', 'tsconfig.tsbuildinfo', '.DS_Store']);

/** Whether a file or folder (path relative to the template root, with `/`) goes into the new project */
export function shouldCopy(relativePath) {
	const parts = relativePath.split('/');
	if (parts.some((part) => SKIP_ANYWHERE.has(part))) return false;
	if (SKIP_TOP_LEVEL.has(parts[0])) return false;
	if (parts.length === 1 && parts[0].startsWith('.env') && parts[0] !== '.env.example') return false;

	return true;
}

/** Package-name rules of npm, kept simple: lowercase letters, digits, `-`, `_`, `.`; null when the name is fine */
export function nameProblem(name) {
	if (!name) return 'Give the project a name';
	if (name.length > 214) return 'The name is too long';
	if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) return 'Use lowercase letters, digits, "-", "_" or "." and start with a letter or digit';

	return null;
}

/** `my-app` -> `My App` */
export function toTitle(name) {
	return name
		.split(/[-_.]+/)
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1))
		.join(' ');
}

/** `owner/repo`, `owner/repo#ref` or a folder: what to copy the template from */
export function parseTemplate(spec) {
	// Anything that looks like a path is a folder
	if (/^(\.|\/|~|[a-zA-Z]:[\\/])/.test(spec)) return { kind: 'folder', dir: path.resolve(spec) };
	const match = /^([\w.-]+)\/([\w.-]+)(?:#(.+))?$/.exec(spec);

	return match ? { kind: 'github', owner: match[1], repo: match[2], ref: match[3] ?? 'master' } : { kind: 'folder', dir: path.resolve(spec) };
}

const appKey = () => `base64:${crypto.randomBytes(32).toString('base64')}`;
const cookieKey = () => crypto.randomBytes(32).toString('base64url');

/** The `.env` of a new project: `.env.example` with the app name and fresh secrets (never the public example values) */
export function makeEnv(example, title) {
	const set = (text, key, value) => text.replace(new RegExp(`^${key}=.*$`, 'm'), () => `${key}=${value}`);

	let env = set(example, 'APP_NAME', /[\s"#]/.test(title) ? `"${title}"` : title);
	env = set(env, 'APP_KEY', appKey());
	env = set(env, 'APP_COOKIE_KEY', `"${cookieKey()}"`);

	return env;
}

/** The README of a new project: short, and it points to where the real documentation is */
export function makeReadme(title, preset) {
	return `# ${title}

Built with [Modyard](https://github.com/DimasAriyanto/nextjs-hono-postgres-template).${preset ? ` Started from the \`${preset}\` preset.` : ''}

## Getting started

\`\`\`bash
npm run db:migrate
npm run db:upgrade
npm run db:sync-permissions
npm run db:seed          # base data and the first admin user
npm run dev
\`\`\`

Fill in the database in \`.env\` first. See \`docs/architecture.md\` and \`docs/recipes.md\` for how the project works,
and \`src/modules/README.md\` for adding and removing modules.
`;
}
