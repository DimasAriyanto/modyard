import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { FRAME_POLICY } from './src/modules/page-builder/embed-providers';

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
	images: {
		remotePatterns: [
			// AWS S3
			{
				protocol: 'https',
				hostname: '*.s3.*.amazonaws.com',
			},
			// Supabase Storage
			{
				protocol: 'https',
				hostname: '*.supabase.co',
				pathname: '/storage/v1/object/public/**',
			},
			// Google (OAuth avatar)
			{
				protocol: 'https',
				hostname: 'lh3.googleusercontent.com',
			},
			// Gravatar
			{
				protocol: 'https',
				hostname: '*.gravatar.com',
			},
			// Unsplash (seeded banner images)
			{
				protocol: 'https',
				hostname: 'images.unsplash.com',
			},
		],
	},
	async redirects() {
		// Articles became posts; old links and search results still arrive here
		return [
			{ source: '/articles', destination: '/posts', permanent: true },
			{ source: '/articles/:slug', destination: '/posts/:slug', permanent: true },
		];
	},
	async rewrites() {
		// A file of the media library is reached at /media/<id>/<name>; the app finds where it is kept
		return { beforeFiles: [{ source: '/media/:id/:name*', destination: '/api/v1/media/:id/file' }] };
	},
	async headers() {
		return [
			{
				source: '/:path*',
				headers: [
					{ key: 'X-Content-Type-Options', value: 'nosniff' },
					{ key: 'X-Frame-Options', value: 'SAMEORIGIN' },
					// Which frames a page may hold. Sources for scripts and images are not limited here
					{ key: 'Content-Security-Policy', value: FRAME_POLICY },
					{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
					{ key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
					{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
				],
			},
		];
	},
};

export default withNextIntl(nextConfig);
