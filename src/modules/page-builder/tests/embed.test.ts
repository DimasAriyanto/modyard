import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import nextConfig from '../../../../next.config';
import { EMBED_FRAME_ORIGINS, EMBED_PROVIDERS, FRAME_POLICY, embedOf } from '@/modules/page-builder/embed-providers';

const SPOTIFY = '4uLU6hMCjMI75M1A2tKUQC';
const FORM = '1FAIpQLSdExampleExampleExample';

describe('embed providers', () => {
	it('builds the frame address of each provider from the link', () => {
		assert.equal(embedOf('https://www.google.com/maps/embed?pb=!1m18!1m12')?.src, 'https://www.google.com/maps/embed?pb=!1m18!1m12');
		assert.equal(embedOf('https://www.google.com/maps?q=Bandung%20Indonesia')?.src, 'https://www.google.com/maps?q=Bandung%20Indonesia&output=embed');
		assert.equal(embedOf(`https://open.spotify.com/track/${SPOTIFY}?si=abc`)?.src, `https://open.spotify.com/embed/track/${SPOTIFY}`);
		assert.equal(embedOf('https://calendar.google.com/calendar/embed?src=team%40example.com')?.src, 'https://calendar.google.com/calendar/embed?src=team%40example.com');
		assert.equal(embedOf('https://calendly.com/someone/30min')?.src, 'https://calendly.com/someone/30min');
		assert.equal(embedOf(`https://docs.google.com/forms/d/e/${FORM}/viewform`)?.src, `https://docs.google.com/forms/d/e/${FORM}/viewform?embedded=true`);
		// Spaces around a pasted link are not part of it, and the scheme may be written in capitals
		// Dots in a path are settled by the URL parser first, so the frame stays on the provider
		assert.equal(embedOf('https://calendly.com/x/../etc')?.src, 'https://calendly.com/etc');
		assert.equal(embedOf(`  HTTPS://calendly.com/someone  `)?.provider, 'calendly');
	});

	it('never lets a frame navigate the page', () => {
		for (const link of ['https://calendly.com/someone', `https://open.spotify.com/album/${SPOTIFY}`, 'https://www.google.com/maps?q=x']) {
			const embed = embedOf(link)!;
			assert.ok(!embed.sandbox.includes('top-navigation'));
			assert.ok(embed.sandbox.includes('allow-scripts'));
		}
	});

	it('refuses links that only look like a provider', () => {
		const refused = [
			'',
			'javascript:alert(1)',
			'data:text/html,<script>alert(1)</script>',
			'//calendly.com/someone',
			'http://calendly.com/someone',
			'https://calendly.com.evil.example/someone',
			'https://evil.example/calendly.com/someone',
			'https://calendly.com@evil.example/someone',
			'https://user:pass@calendly.com/someone',
			'https://calendly.com:8443/someone',
			'https://CALENDLY.COM.evil.example/someone',
			'https://calendly.com/some one',
			'https://calendly.com/some\none',
			'https://calendly.com/some\u0000one',
			'https://calendly.com/söme',
			'https://calendly.com/a/b/c',
			`https://open.spotify.com/track/short`,
			`https://open.spotify.com.evil.example/track/${SPOTIFY}`,
			`https://open.spotify.com/user/${SPOTIFY}`,
			'https://www.google.com/search?q=x',
			'https://www.google.com/maps/embed',
			'https://www.google.com/maps/embed/../../evil',
			'https://calendar.google.com/calendar/render?src=x',
			`https://docs.google.com/document/d/e/${FORM}/viewform`,
			`https://docs.google.com/forms/d/e/${FORM}/edit`,
			'https://www.youtube.com/embed/dQw4w9WgXcQ',
			`https://calendly.com/${'a'.repeat(3000)}`,
		];
		for (const link of refused) assert.equal(embedOf(link), null, link);
	});

	it('names the origins a page may frame, once each', () => {
		assert.ok(EMBED_FRAME_ORIGINS.includes('https://calendly.com'));
		assert.ok(EMBED_FRAME_ORIGINS.includes('https://www.youtube-nocookie.com'));
		assert.equal(new Set(EMBED_FRAME_ORIGINS).size, EMBED_FRAME_ORIGINS.length);
		assert.ok(EMBED_FRAME_ORIGINS.every((origin) => /^https:\/\/[a-z.-]+$/.test(origin)));
	});

	it('limits the frames of every page to the providers and what the site uses', async () => {
		assert.ok(FRAME_POLICY.startsWith("frame-src 'self' "));
		for (const provider of Object.values(EMBED_PROVIDERS)) assert.ok(FRAME_POLICY.includes(provider.origin));
		assert.ok(FRAME_POLICY.includes('https://accounts.google.com') && FRAME_POLICY.includes('https://www.googletagmanager.com'));
		// Only frames are limited: a policy that named scripts or images would break the site
		assert.doesNotMatch(FRAME_POLICY, /script-src|default-src|img-src|\*/);

		const rules = await nextConfig.headers!();
		const headers = rules.find((rule) => rule.source === '/:path*')!.headers;
		assert.equal(headers.find((header) => header.key === 'Content-Security-Policy')?.value, FRAME_POLICY);
		assert.ok(headers.some((header) => header.key === 'X-Frame-Options'));
	});
});
