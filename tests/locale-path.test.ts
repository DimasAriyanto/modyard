import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLocalizablePath, localizePath, splitLocalePath } from '@/i18n/config';

test('the default language has no prefix, the others do', () => {
	assert.equal(localizePath('/about', 'id', 'id'), '/about');
	assert.equal(localizePath('/about', 'en', 'id'), '/en/about');
	assert.equal(localizePath('/', 'en', 'id'), '/en');
	assert.equal(localizePath('/posts?category=a&page=2', 'en', 'id'), '/en/posts?category=a&page=2');
	assert.equal(localizePath('/#team', 'en', 'id'), '/en#team');
	// When English is the default, Indonesian is the one with a prefix
	assert.equal(localizePath('/about', 'en', 'en'), '/about');
	assert.equal(localizePath('/about', 'id', 'en'), '/id/about');
});

test('links that are not pages of the site stay as they are', () => {
	for (const href of ['/gundala-admin/d', '/login', '/api/v1/x', '/uploads/a.png', '/_next/x', 'https://example.com/a', '//cdn.example.com/a', 'mailto:a@b.c', '#top', 'about']) {
		assert.equal(localizePath(href, 'en', 'id'), href, href);
		assert.equal(isLocalizablePath(href), false, href);
	}
	// A page that already names a language is left alone
	assert.equal(localizePath('/en/about', 'en', 'id'), '/en/about');
	assert.equal(localizePath('/id/about', 'en', 'id'), '/id/about');
});

test('the language is read from the front of an address', () => {
	assert.deepEqual(splitLocalePath('/en/about'), { locale: 'en', path: '/about' });
	assert.deepEqual(splitLocalePath('/en'), { locale: 'en', path: '/' });
	assert.deepEqual(splitLocalePath('/en?x=1'), { locale: 'en', path: '/?x=1' });
	assert.deepEqual(splitLocalePath('/en/posts?category=a'), { locale: 'en', path: '/posts?category=a' });
	assert.deepEqual(splitLocalePath('/about'), { locale: null, path: '/about' });
	// Only a whole first segment counts
	assert.deepEqual(splitLocalePath('/english'), { locale: null, path: '/english' });
	assert.deepEqual(splitLocalePath('/idea/en'), { locale: null, path: '/idea/en' });
});
