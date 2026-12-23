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
					// A color written as a hex value in a class, such as text-[#FF8A65]
					'Literal[value=/\\b(bg|text|border|ring|fill|stroke|from|via|to|divide|outline|decoration|shadow|accent|caret)-\\[#[0-9a-fA-F]{3,8}\\]/]',
					'TemplateElement[value.raw=/\\b(bg|text|border|ring|fill|stroke|from|via|to|divide|outline|decoration|shadow|accent|caret)-\\[#[0-9a-fA-F]{3,8}\\]/]',
				].map((selector) => ({
					selector,
					message: 'Use a theme token (text-destructive, bg-success/10, text-muted-foreground...) instead of a palette color. See AGENTS.md.',
				})),
			],
		},
	},
	{
		// Raw form and table tags come from the shadcn primitives in components/ui. The places below need the bare tag:
		// printed documents, the page editor and its canvas (draggable tiles, bare triggers), the public table element,
		// a hidden file input, the native color input, a brand button, and image triggers. Add to the list only with a reason.
		files: ['src/**/*.tsx'],
		ignores: [
			'src/components/ui/**',
			'src/components/invoice/**',
			'src/components/receipt/**',
			'src/components/whatsapp-button.tsx',
			'src/components/media-field.tsx',
			'src/features/media/components/media-browser.tsx',
			'src/modules/page-builder/elements/table/**',
			'src/modules/page-builder/ui/components/editor/**',
			'src/modules/page-builder/ui/components/render/gallery.tsx',
			'src/modules/page-builder/ui/components/website/theme/header-buttons.tsx',
			// There is no color input among the primitives
			'src/features/setting/components/website/appearance-fields.tsx',
			'src/modules/page-builder/ui/components/website/theme/color-fields.tsx',
		],
		rules: {
			'react/forbid-elements': ['error', { forbid: [
				{ element: 'button', message: 'Use Button from @/components/ui/button. See AGENTS.md.' },
				{ element: 'input', message: 'Use Input (or Checkbox, Switch, RadioGroup) from @/components/ui. See AGENTS.md.' },
				{ element: 'select', message: 'Use Select from @/components/ui/select. See AGENTS.md.' },
				{ element: 'textarea', message: 'Use Textarea from @/components/ui/textarea. See AGENTS.md.' },
				{ element: 'table', message: 'Use Table from @/components/ui/table, or DataTable for a list. See AGENTS.md.' },
			] }],
		},
	},
	{
		ignores: ['node_modules/**', '.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'module-store/**', 'reference/**'],
	},
];

export default eslintConfig;
