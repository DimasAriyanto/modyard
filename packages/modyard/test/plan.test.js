import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { addModules } from '../src/cli.js';
import { planAdd } from '../src/plan.js';
import { parseTemplate } from '../src/source.js';

const available = new Map([
	['company', { dependsOn: [] }],
	['tax', { dependsOn: ['company'] }],
	['invoice', { dependsOn: ['tax', 'contact'] }],
	['contact', { dependsOn: ['company'] }],
]);

test('dependencies come first and installed modules are left alone', () => {
	const plan = planAdd({ requested: ['invoice'], installed: new Set(['company']), stored: new Set(), available });
	assert.deepEqual(plan.toCopy, ['tax', 'contact', 'invoice']);
	assert.deepEqual(plan.alreadyInstalled, []);
});

test('modules already in the store are not copied again, installed ones are reported, unknown ones are listed', () => {
	const plan = planAdd({ requested: ['tax', 'company', 'nope'], installed: new Set(['company']), stored: new Set(['tax']), available });
	assert.deepEqual(plan.toCopy, []);
	assert.deepEqual(plan.alreadyInstalled, ['company']);
	assert.deepEqual(plan.unknown, ['nope']);
});

test('template sources', () => {
	assert.equal(parseTemplate('owner/repo#v2').ref, 'v2');
	assert.equal(parseTemplate('./template').kind, 'folder');
	assert.throws(() => parseTemplate('nonsense'), /not a folder/);
});

const write = (file, text) => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
};

test('add copies a module and what it needs into module-store, then calls module:add', async () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'modyard-test-'));
	const source = path.join(root, 'source');
	const project = path.join(root, 'project');
	write(path.join(source, 'src/modules/company/module.json'), JSON.stringify({ name: 'company' }));
	write(path.join(source, 'module-store/tax/module.json'), JSON.stringify({ name: 'tax', dependsOn: ['company'] }));
	write(path.join(source, 'module-store/tax/server/schema.ts'), 'export {};');
	write(path.join(source, 'module-store/invoice/module.json'), JSON.stringify({ name: 'invoice', dependsOn: ['tax'] }));
	write(path.join(project, 'package.json'), '{}');
	write(path.join(project, 'scripts/modules.ts'), '');
	write(path.join(project, 'src/modules/company/module.json'), JSON.stringify({ name: 'company' }));

	const calls = [];
	const logs = [];
	await addModules({ projectDir: project, names: ['invoice'], template: source, run: (...call) => (calls.push(call), true), log: (line) => logs.push(line) });

	assert.ok(fs.existsSync(path.join(project, 'module-store/tax/server/schema.ts')));
	assert.ok(fs.existsSync(path.join(project, 'module-store/invoice/module.json')));
	assert.deepEqual(calls[0].slice(0, 2), ['npm', ['run', 'module:add', '--', 'invoice']]);

	await assert.rejects(addModules({ projectDir: project, names: ['ghost'], template: source, run: () => true, log: () => {} }), /Unknown module: ghost/);
	await assert.rejects(addModules({ projectDir: root, names: ['tax'], template: source, run: () => true, log: () => {} }), /not a Modyard project/);
});
