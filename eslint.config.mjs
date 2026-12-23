import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import moduleBoundaries from './scripts/eslint-module-boundaries.mjs';

const eslintConfig = [
	...nextCoreWebVitals,
	...nextTypescript,
	{
		// Module UI and contracts ship to the browser — they reach the server through the API only
		files: ['src/modules/*/ui/**', 'src/modules/*/elements/**', 'src/modules/*/contracts.ts', 'src/modules/*/widgets.ts', 'src/modules/*/home.tsx', 'src/modules/*/not-found.tsx', 'src/modules/*/site.ts', 'src/modules/*/sitemap.ts'],
		rules: {
			'no-restricted-imports': ['error', { patterns: ['@/server', '@/server/**', '**/server/**'] }],
		},
	},
	{
		files: ['src/modules/**/*.{ts,tsx}'],
		plugins: { modules: { rules: { boundaries: moduleBoundaries } } },
		rules: { 'modules/boundaries': 'error' },
	},
	{
		// Colors come from theme tokens (text-destructive, bg-success/10, ...), never from the Tailwind palette
		files: ['src/**/*.{ts,tsx}'],
		ignores: [
			'src/components/ui/status-badge.tsx', // the one place that maps statuses to palette colors
			'src/components/ui/badge.tsx',
			'src/components/ui/sonner.tsx',
			'src/components/invoice/invoice.tsx', // printed documents keep fixed colors
			'src/components/receipt/receipt.tsx',
			'src/components/whatsapp-button.tsx', // brand colors
		],
		rules: {
			'no-restricted-syntax': [
				'error',
				...[
					'Literal[value=/\\b(bg|text|border|ring|fill|stroke|from|via|to|divide|outline|decoration|shadow|accent|caret)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]{2,3}\\b/]',
					'TemplateElement[value.raw=/\\b(bg|text|border|ring|fill|stroke|from|via|to|divide|outline|decoration|shadow|accent|caret)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]{2,3}\\b/]',
				].map((selector) => ({
					selector,
					message: 'Use a theme token (text-destructive, bg-success/10, text-muted-foreground...) instead of a palette color. See AGENTS.md.',
				})),
			],
		},
	},
	{
		ignores: ['node_modules/**', '.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'module-store/**', 'reference/**'],
	},
];

export default eslintConfig;
