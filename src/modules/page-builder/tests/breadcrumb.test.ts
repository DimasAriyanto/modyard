import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import type { TSiteLink } from '@/types/site';
import { buildTrail } from '@/modules/page-builder/ui/breadcrumb-trail';
import { breadcrumbJsonLd, PublicBreadcrumb } from '@/modules/page-builder/ui/components/public-breadcrumb';

const link = (title: string, href: string | null, children: TSiteLink[] = []): TSiteLink => ({ id: title, title, description: '', href, newTab: false, mega: false, children });
const menu = [link('Services', null, [link('Pricing', '/pricing')]), link('About', '/about')];
const page = (title: string, path: string, isHome = false) => ({ title, path, locale: 'en', isHome });

describe('breadcrumb trail', () => {
	it('lists the menu items above the page', () => {
		const trail = buildTrail(menu, page('Pricing', '/pricing'), '/');
		assert.deepEqual(trail.map((crumb) => crumb.title), ['Home', 'Services', 'Pricing']);
		assert.equal(trail[1].href, null);
		assert.equal(trail[2].href, null);
	});

	it('puts a page outside the menu under Home', () => {
		assert.deepEqual(buildTrail(menu, page('Terms', '/terms'), '/').map((crumb) => crumb.title), ['Home', 'Terms']);
	});

	it('has no trail on the home page and says Beranda in Indonesian', () => {
		assert.deepEqual(buildTrail(menu, page('Home', '/', true), '/'), []);
		assert.equal(buildTrail(menu, { ...page('Tentang', '/id/tentang'), locale: 'id' }, '/id')[0].title, 'Beranda');
	});

	it('renders the links and the structured data', () => {
		const trail = buildTrail(menu, page('About', '/about'), '/');
		const html = renderToStaticMarkup(createElement(PublicBreadcrumb, { trail, currentPath: '/about' }));
		assert.match(html, /href="\/"/);
		assert.match(html, /aria-current="page"/);
		const data = breadcrumbJsonLd(trail, '/about');
		assert.equal(data['@type'], 'BreadcrumbList');
		assert.equal(data.itemListElement.length, 2);
		assert.match(data.itemListElement[1].item, /\/about$/);
	});
});
