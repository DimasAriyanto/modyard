import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeEnv, nameProblem, parseTemplate, shouldCopy, toTitle } from '../src/lib.js';

test('what is copied', () => {
	assert.equal(shouldCopy('src/app/page.tsx'), true);
	assert.equal(shouldCopy('.env.example'), true);
	assert.equal(shouldCopy('.env'), false);
	assert.equal(shouldCopy('.env.local'), false);
	assert.equal(shouldCopy('node_modules/x/index.js'), false);
	assert.equal(shouldCopy('src/node_modules/x'), false);
	assert.equal(shouldCopy('.next/cache'), false);
	assert.equal(shouldCopy('packages/create-modyard/bin/index.js'), false);
	assert.equal(shouldCopy('reference/education-platform'), false);
	assert.equal(shouldCopy('docs/packages/x.md'), true);
});

test('project names', () => {
	assert.equal(nameProblem('my-app'), null);
	assert.equal(nameProblem('shop_2.0'), null);
	assert.match(nameProblem('My App'), /lowercase/);
	assert.match(nameProblem('-app'), /start/);
	assert.match(nameProblem(''), /name/);
	assert.equal(toTitle('my-shop_app'), 'My Shop App');
});

test('template sources', () => {
	assert.deepEqual(parseTemplate('owner/repo'), { kind: 'github', owner: 'owner', repo: 'repo', ref: 'master' });
	assert.equal(parseTemplate('owner/repo#v1.2').ref, 'v1.2');
	assert.equal(parseTemplate('./template').kind, 'folder');
	assert.equal(parseTemplate('/abs/path/to/template').kind, 'folder');
});

test('the generated .env has the name and fresh secrets', () => {
	const example = 'APP_NAME=Modyard\nAPP_KEY=CHANGE_ME\nAPP_COOKIE_KEY=CHANGE_ME\nDB_HOST=127.0.0.1\n';
	const one = makeEnv(example, 'My Shop');
	const two = makeEnv(example, 'My Shop');
	assert.match(one, /^APP_NAME="My Shop"$/m);
	assert.match(one, /^APP_KEY=base64:/m);
	assert.match(one, /^DB_HOST=127\.0\.0\.1$/m);
	assert.doesNotMatch(one, /CHANGE_ME/);
	assert.notEqual(one, two);
});
