import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { missingTranslationNotice } from '@/modules/page-builder/ui/translation-notice';

describe('missing translation notice', () => {
	it('says nothing when the page is in the visitor language', () => {
		assert.equal(missingTranslationNotice('en', 'en', 'page'), null);
	});

	it('speaks the visitor language', () => {
		assert.match(missingTranslationNotice('en', 'id', 'post')!, /This post is not available in English yet.*Indonesian version/);
		assert.match(missingTranslationNotice('id', 'en', 'page')!, /Halaman ini belum tersedia dalam bahasa Indonesia.*bahasa Inggris/);
	});
});
