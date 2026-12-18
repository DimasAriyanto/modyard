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

test('the demo home page has a grid of tiles whose pictures are in the project', async () => {
	const { existsSync } = await import('node:fs');
	const { join } = await import('node:path');
	const home = await ok('GET', '/pages/public/home?locale=id');
	const grid = home.document.sections.find((section: { settings: { layout?: string } }) => section.settings.layout === 'grid');

	assert.ok(grid, 'no grid section on the home page');
	assert.ok(grid.columns.some((column: { settings?: { rows?: number } }) => (column.settings?.rows ?? 1) > 1), 'every tile is one row tall');
	for (const column of grid.columns as { settings?: { image?: string } }[]) {
		if (column.settings?.image) assert.ok(existsSync(join(process.cwd(), 'public', column.settings.image)), `${column.settings.image} is missing`);
	}
});

test('the demo home page shows the contact form, and the story page is published', async () => {
	const home = await ok('GET', '/pages/public/home?locale=id');
	const forms = await ok('GET', '/forms');
	const shown = JSON.stringify(home.document).match(/"form_id":"([^"]+)"/)?.[1];

	assert.ok(shown, 'the home page has no form');
	assert.ok(forms.some((form: { id: string }) => form.id === shown), 'the form on the home page does not exist');

	const story = await ok('GET', '/pages/public/slug/our-story?locale=id');
	assert.ok(story.document.sections.length > 3);
});
