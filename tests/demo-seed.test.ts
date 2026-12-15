import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_SEEDS } from '@/modules/_generated/seeds';
import { ok } from './helpers';

const runAll = async () => {
	const results: string[] = [];
	for (const seed of MODULE_SEEDS) results.push(`${seed.module}: ${await seed.run()}`);

	return results;
};

test('demo data fills every module', async () => {
	const results = await runAll();
	assert.deepEqual(results.filter((line) => line.includes('skipped')), []);
});

test('running it again changes nothing', async () => {
	const results = await runAll();
	assert.ok(results.every((line) => line.endsWith('skipped, already has data')), results.join('\n'));
});

test('every installed module answers with its demo data', async () => {
	// Listing paths follow the module names, with these exceptions
	const paths: Record<string, string> = { 'page-builder': '/pages', company: '/companies', tax: '/taxes', uom: '/uoms' };
	for (const { module } of MODULE_SEEDS) {
		const rows = await ok('GET', `${paths[module] ?? `/${module}s`}?limit=50`);
		assert.ok(rows.length > 0, `${module} has no rows`);
	}
});
