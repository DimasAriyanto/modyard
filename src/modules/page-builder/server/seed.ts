import type { TModuleSeed } from '@/types/module';
import { CONTENT_LOCALES, DEFAULT_CONTENT_LOCALE } from '@/i18n/config';
import type { TColumnSettings, TElementType, TPageBlock, TPageDocument, TPageElement, TPageSection } from '../contracts';
import { toTextElement } from '../text-convert';
import { categoryRepository } from './content-repository';
import { albumService, categoryService, downloadService } from './content-service';
import { seedDemoForms } from './demo-forms';
import { formRepository } from './form-repository';
import { LEGAL_PAGES } from './legal-content';
import { pageRepository } from './repository';
import { pageService, postService } from './service';
import { menuRepository } from './site-repository';
import { menuService } from './site-service';
import { ensureSystemPages } from './system-pages';

let ids = 0;
const nextId = () => `demo-${++ids}`;

const element = <T extends TElementType>(type: T, content: Extract<TPageElement, { type: T }>['content'], align: 'left' | 'center' = 'left') =>
	// Headings and paragraphs are written the old way here, and become Text
	toTextElement({ id: nextId(), type, settings: { align }, content } as TPageElement);

function section(settings: Partial<TPageSection['settings']>, ...columns: TPageElement[][]): TPageSection {
	const desktop = 12 / columns.length;

	return {
		id: nextId(),
		settings: { background: 'none', padding: 'md', width: 'contained', ...settings },
		columns: columns.map((elements) => ({ id: nextId(), width: { desktop, tablet: columns.length > 1 ? 6 : 12, mobile: 12 }, elements })),
	};
}

const blockSection = (block: TPageBlock, settings: Partial<TPageSection['settings']> = {}): TPageSection => ({
	id: nextId(),
	settings: { background: 'none', padding: 'md', width: 'contained', ...settings },
	block,
	columns: [],
});

/** Shows the components that need no uploaded pictures */
const showcase = (): TPageSection[] => [
	blockSection(
		{
			type: 'carousel',
			minHeight: 420,
			autoplay: 5,
			showArrows: true,
			showDots: true,
			items: [
				{ imageUrl: '', imageAlt: '', subtitle: 'Carousel', title: 'Slide pertama', text: 'Tambahkan gambar lewat pengaturan slide.', linkLabel: '', linkUrl: '' },
				{ imageUrl: '', imageAlt: '', subtitle: 'Carousel', title: 'Slide kedua', text: 'Berpindah otomatis setiap 5 detik.', linkLabel: 'Hubungi kami', linkUrl: '/contact' },
			],
		},
		{ padding: 'none', width: 'full' },
	),
	section({}, [element('table-of-contents', { title: 'Daftar isi' })]),
	section({}, [
		element('heading', { text: 'Alur kerja', level: 2 }),
		element('pipeline', {
			direction: 'horizontal',
			items: [
				{ title: 'Konsultasi', text: 'Ceritakan kebutuhan Anda.' },
				{ title: 'Pengerjaan', text: 'Kami susun dan kabari progresnya.' },
				{ title: 'Serah terima', text: 'Hasil diuji bersama.' },
			],
		}),
		element('heading', { text: 'Angka', level: 2 }),
		element('info-grid', {
			columns: 3,
			items: [
				{ label: 'Berdiri', value: '2020' },
				{ label: 'Proyek', value: '120+' },
				{ label: 'Kota', value: '8' },
			],
		}),
		element('table', { header: true, caption: 'Contoh paket', rows: [['Paket', 'Isi'], ['Dasar', '1 halaman'], ['Lengkap', '10 halaman']] }),
	]),
	blockSection({ type: 'separator', label: 'Perjalanan kami', line: 'solid', align: 'center' }, { padding: 'sm' }),
	blockSection({
		type: 'milestones',
		heading: '',
		variant: 'timeline',
		items: [
			{ period: '2020', title: 'Mulai', text: 'Proyek pertama.' },
			{ period: '2024', title: 'Tumbuh', text: 'Tim bertambah.' },
		],
	}),
	blockSection(
		{
			type: 'card-carousel',
			heading: 'Layanan',
			perView: 3,
			items: ['Konsultasi', 'Implementasi', 'Pelatihan', 'Pemeliharaan'].map((title) => ({
				imageUrl: '',
				title,
				text: 'Deskripsi singkat layanan.',
				linkUrl: '',
				linkLabel: '',
			})),
		},
		{ background: 'muted' },
	),
	section({}, [
		element('heading', { text: 'Kata pelanggan', level: 2 }, 'center'),
		element('testimonials', {
			items: [
				{ quote: 'Pengerjaannya rapi dan tepat waktu.', name: 'Sari', role: 'Pemilik toko', imageUrl: '' },
				{ quote: 'Mudah diubah sendiri.', name: 'Budi', role: 'Staf pemasaran', imageUrl: '' },
			],
		}),
	]),
];

type TTile = { width: [number, number]; rows: number; radius: NonNullable<NonNullable<TPageSection['columns'][number]['settings']>['radius']>; image?: string; elements?: TPageElement[]; background?: 'primary' };

/** A grid of tiles of different heights: pictures cut in leaf, arch and pill shapes around a tile of text */
const mosaic = (): TPageSection => {
	const tiles: TTile[] = [
		{ width: [3, 6], rows: 2, radius: 'arch', image: '/demo/mosaic-1.svg' },
		{
			width: [6, 12],
			rows: 1,
			radius: 'leaf-a',
			background: 'primary',
			elements: [
				element('heading', { text: 'Made by hand, found in town', level: 2 }),
				element('paragraph', { text: 'Olive oil pressed down the road, cheese aged in our own cellar and bread out of the oven by seven.' }),
				element('button', { label: 'Visit the shop', url: '/contact', variant: 'outline', newTab: false }),
			],
		},
		{ width: [3, 6], rows: 2, radius: 'leaf-b', image: '/demo/mosaic-3.svg' },
		{ width: [3, 6], rows: 1, radius: 'pill', image: '/demo/mosaic-2.svg' },
		{ width: [3, 6], rows: 1, radius: 'leaf-a', image: '/demo/mosaic-4.svg' },
	];

	return {
		id: nextId(),
		settings: { background: 'none', padding: 'lg', width: 'contained', layout: 'grid', rowHeight: 'md', gap: 'md' },
		columns: tiles.map(({ width, rows, radius, image, elements = [], background }) => ({
			id: nextId(),
			width: { desktop: width[0], tablet: width[1], mobile: 12 },
			settings: { radius, rows, ...(image ? { image } : {}), ...(background ? { background, padding: 'lg' as const, align: 'center' as const } : {}) },
			elements,
		})),
	};
};

/** A section whose columns are written out, for the ones that need their own settings */
const wide = (settings: Partial<TPageSection['settings']>, columns: { width?: [number, number]; settings?: TColumnSettings; elements: TPageElement[] }[]): TPageSection => ({
	id: nextId(),
	settings: { background: 'none', padding: 'md', width: 'contained', ...settings },
	columns: columns.map(({ width = [12 / columns.length, 12], settings: columnSettings, elements }) => ({
		id: nextId(),
		width: { desktop: width[0], tablet: width[1], mobile: 12 },
		...(columnSettings ? { settings: columnSettings } : {}),
		elements,
	})),
});

const picture = (url: string, alt: string, shape: 'circle' | 'leaf-left' | 'leaf-right') => element('image', { url, alt, caption: '', link: '', shape }, 'center');

export const homeDocument = (contactFormId?: string): TPageDocument => ({
	sections: [
		// A picture behind the words, washed dark so they stay readable
		wide({ padding: 'lg', width: 'full', image: '/demo/hero-shelves.svg', overlay: 'strong', minHeight: 'lg', align: 'center', animation: 'fade' }, [
			{
				elements: [
					element('badge', { text: 'Open since 2012' }, 'center'),
					element('heading', { text: 'Good food, slowly made', level: 1 }, 'center'),
					element('paragraph', { text: 'Cheese, olive oil, cured meats and bread from makers within a day of our door.' }, 'center'),
					element('button', { label: 'Our story', url: '/our-story', variant: 'primary', newTab: false }, 'center'),
				],
			},
		]),
		section(
			{ padding: 'md' },
			[element('info-grid', { columns: 3, items: [{ label: 'Makers we buy from', value: '40' }, { label: 'Years open', value: '12' }, { label: 'Cheeses on the counter', value: '30' }] })],
		),
		mosaic(),
		section({ background: 'muted', padding: 'lg' }, [
			element('heading', { text: 'From the counter', level: 2 }, 'center'),
			element('card-grid', {
				columns: 3,
				items: [
					{ imageUrl: '/demo/mosaic-1.svg', title: 'Olive oil', text: 'Cold pressed, bottled the week it is made.', linkUrl: '/contact', linkLabel: 'Ask for a taste' },
					{ imageUrl: '/demo/mosaic-3.svg', title: 'Aged cheese', text: 'Eighteen months in our cellar, cut to order.', linkUrl: '/contact', linkLabel: 'Ask for a taste' },
					{ imageUrl: '/demo/mosaic-5.svg', title: 'Spices', text: 'Smoked paprika and a dozen more, ground in small lots.', linkUrl: '/contact', linkLabel: 'Ask for a taste' },
				],
			}),
		]),
		section({ padding: 'lg' }, [
			element('heading', { text: 'What our neighbours say', level: 2 }, 'center'),
			element('testimonials', {
				items: [
					{ quote: 'The only place I trust for a cheese board.', name: 'Maya', role: 'Caterer', imageUrl: '/demo/team-1.svg' },
					{ quote: 'They let me taste everything before I buy.', name: 'Daniel', role: 'Regular since 2014', imageUrl: '/demo/team-2.svg' },
					{ quote: 'Bread that is still warm at the door.', name: 'Ines', role: 'Neighbour', imageUrl: '/demo/team-3.svg' },
				],
			}),
		]),
		wide({ background: 'muted', padding: 'lg' }, [
			{
				width: [6, 12],
				settings: { align: 'center' },
				elements: [
					element('heading', { text: 'Visit or write to us', level: 2 }),
					element('paragraph', { text: 'Come by for a taste, or send a note and we will have your order ready.' }),
					element('list', { items: ['Monday to Friday, 8:00 to 18:00', 'Saturday, 8:00 to 14:00', 'Closed on Sunday'], ordered: false }),
					element('accordion', {
						items: [
							{ title: 'Do you deliver?', text: 'Yes, within the city on weekdays. Ask at the counter or send us a note.' },
							{ title: 'Can I order for an event?', text: 'Send the date and the number of guests, and we will suggest a board.' },
						],
					}),
				],
			},
			{ width: [6, 12], settings: { background: 'card', border: 'thin', radius: 'xl', padding: 'lg', shadow: 'sm' }, elements: contactFormId ? [element('form', { form_id: contactFormId })] : [] },
		]),
	],
});

export const storyDocument = (): TPageDocument => ({
	sections: [
		section({ background: 'muted', padding: 'lg' }, [
			element('badge', { text: 'Our story' }, 'center'),
			element('heading', { text: 'Three friends, one counter', level: 1 }, 'center'),
			element('paragraph', { text: 'We started with a folding table at the Saturday market and a wheel of cheese we could barely afford.' }, 'center'),
		]),
		wide({ padding: 'lg' }, [
			{ width: [6, 12], settings: { image: '/demo/mosaic-2.svg', radius: 'leaf-a', minHeight: 'lg' }, elements: [] },
			{
				width: [6, 12],
				settings: { align: 'center', padding: 'md' },
				elements: [
					element('heading', { text: 'We buy from people we know', level: 2 }),
					element('paragraph', { text: 'Every maker on our shelves has stood at our counter. We know the farm, the press and the cellar, and we can tell you who made what you are holding.' }),
					element('paragraph', { text: 'That is why the shelves are small and the stock changes with the season.' }),
				],
			},
		]),
		blockSection({
			type: 'milestones',
			heading: 'How we grew',
			variant: 'timeline',
			items: [
				{ period: '2012', title: 'The market stall', text: 'A folding table, one cheese and a lot of tasting.' },
				{ period: '2016', title: 'The first shop', text: 'A narrow room on the high street, with a cellar underneath.' },
				{ period: '2020', title: 'Home delivery', text: 'Boxes on weekdays, packed the same morning.' },
				{ period: '2024', title: 'A second counter', text: 'A bakery corner, so the bread no longer has to travel.' },
			],
		}, { background: 'muted' }),
		wide({ padding: 'lg' }, [
			{ width: [12, 12], elements: [element('heading', { text: 'The people behind the counter', level: 2 }, 'center')] },
		]),
		wide({ padding: 'none' }, [
			{ width: [4, 12], elements: [picture('/demo/team-1.svg', 'Portrait of Maya', 'circle'), element('heading', { text: 'Maya', level: 3 }, 'center'), element('paragraph', { text: 'Cheese and cellar.' }, 'center')] },
			{ width: [4, 12], elements: [picture('/demo/team-2.svg', 'Portrait of Daniel', 'leaf-left'), element('heading', { text: 'Daniel', level: 3 }, 'center'), element('paragraph', { text: 'Bread and ovens.' }, 'center')] },
			{ width: [4, 12], elements: [picture('/demo/team-3.svg', 'Portrait of Ines', 'leaf-right'), element('heading', { text: 'Ines', level: 3 }, 'center'), element('paragraph', { text: 'Oils, spices and the books.' }, 'center')] },
		]),
		wide({ background: 'primary', padding: 'lg' }, [
			{
				elements: [
					element('heading', { text: 'Come and say hello', level: 2 }, 'center'),
					element('paragraph', { text: 'The kettle is always on and there is always something to taste.' }, 'center'),
					element('button', { label: 'Get in touch', url: '/contact', variant: 'outline', newTab: false }, 'center'),
				],
			},
		]),
	],
});

const seedPages = async () => {
	// The contact form comes with the demo forms, so it is found by its name
	const contactForm = (await formRepository.findAll()).find((form) => form.name === 'Contact us');

	const home = await pageService.create({
		title: 'Beranda',
		slug: 'beranda',
		locale: DEFAULT_CONTENT_LOCALE,
		is_home: true,
		seo_description: 'A small food shop: cheese, oil, cured meats and bread from nearby makers.',
		document: homeDocument(contactForm?.id),
	});
	await pageService.publish(home.id);

	const story = await pageService.create({
		title: 'Our story',
		slug: 'our-story',
		locale: DEFAULT_CONTENT_LOCALE,
		is_home: false,
		seo_description: 'Who we are, how the shop grew and the people behind the counter.',
		document: storyDocument(),
	});
	await pageService.publish(story.id);

	await pageService.create({
		title: 'Layanan',
		slug: 'layanan',
		locale: DEFAULT_CONTENT_LOCALE,
		is_home: false,
		document: { sections: [section({}, [element('heading', { text: 'Layanan kami', level: 1 }), element('list', { items: ['Konsultasi', 'Implementasi', 'Pelatihan'], ordered: false })])] },
	});

	const components = await pageService.create({
		title: 'Contoh Komponen',
		slug: 'contoh-komponen',
		locale: DEFAULT_CONTENT_LOCALE,
		is_home: false,
		document: { sections: showcase() },
	});
	await pageService.publish(components.id);

	return '4 pages (home, our story and component showcase published, one draft)';
};

const seedContent = async () => {
	const locale = DEFAULT_CONTENT_LOCALE;
	const news = await categoryService.create({ name: 'Berita', locale, is_active: true });
	const notices = await categoryService.create({ name: 'Pengumuman', locale, is_active: true });

	const posts = [
		{ title: 'Website baru kami sudah hadir', category: news.id, description: 'Tampilan baru yang lebih ringan dan mudah dikelola.', publish: true },
		{ title: 'Jam layanan selama libur', category: notices.id, description: 'Perubahan jam layanan pada hari libur nasional.', publish: true },
		{ title: 'Rencana kegiatan tahun depan', category: news.id, description: 'Masih disusun, belum diterbitkan.', publish: false },
	];
	for (const { title, category, description, publish } of posts) {
		const post = await postService.create({
			title,
			locale,
			category_id: category,
			seo_description: description,
			document: { sections: [section({}, [element('paragraph', { text: description }), element('paragraph', { text: 'Ubah isi tulisan ini lewat menu Website, Posts.' })])] },
		});
		if (publish) await postService.publish(post.id);
	}

	// Without files: they have to be uploaded through the media library
	await albumService.create({ title: 'Dokumentasi Kegiatan', locale, status: 'draft', items: [] });
	await downloadService.create({ title: 'Brosur dan Formulir', locale, status: 'draft', items: [] });

	return '2 categories, 3 posts, 1 album and 1 download collection';
};

const HEADER_MENU = {
	id: { title: 'Menu utama', items: ['Beranda', 'Berita', 'Galeri', 'Unduhan', 'Kontak'] },
	en: { title: 'Main menu', items: ['Home', 'News', 'Gallery', 'Downloads', 'Contact'] },
};
const HEADER_URLS = ['/', '/posts', '/galleries', '/downloads', '/contact'];

/** The header has no links of its own, so a site without these shows none */
const seedMenus = async () => {
	const existing = await menuRepository.findAll();
	let created = 0;

	for (const locale of CONTENT_LOCALES) {
		if (existing.some((group) => group.placement === 'header-main' && group.locale === locale)) continue;

		const { title, items } = HEADER_MENU[locale];
		const header = await menuService.create({ title, locale, placement: 'header-main', description: '', is_active: true });
		await menuService.saveItems(header.id, {
			revision: header.revision,
			items: items.map((label, index) => ({
				id: nextId(), title: label, description: '', link_type: 'custom' as const, target_id: null, url: HEADER_URLS[index], new_tab: false, submenu: 'dropdown' as const, visible: true, children: [],
			})),
		});
		created++;
	}

	return created ? `${created} header menus` : null;
};

/** Checked one by one, since the footer and sign-in screens link to each of them */
const seedLegalPages = async () => {
	let created = 0;

	for (const { slug, title, html } of LEGAL_PAGES) {
		for (const locale of CONTENT_LOCALES) {
			if (await pageRepository.findBySlug('page', locale, slug)) continue;

			const page = await pageService.create({
				title: title[locale],
				slug,
				locale,
				is_home: false,
				document: { sections: [section({}, [element('heading', { text: title[locale], level: 1 }), element('rich-text', { html: html[locale] })])] },
			});
			await pageService.publish(page.id);
			created++;
		}
	}

	return created ? `${created} legal pages` : null;
};

const seedForm = async () => {
	if ((await formRepository.findAll()).length > 0) return null;

	return `${await seedDemoForms()} forms with submissions`;
};

/** The parts are checked apart, so a site that already has pages still gets the demo posts */
const seed: TModuleSeed = async () => {
	const results: string[] = [];
	// The forms come first, because the home page shows one of them
	const forms = await seedForm();
	if ((await pageRepository.count({ type: 'page' })) === 0) results.push(await seedPages());
	if ((await categoryRepository.findAll({})).length === 0) results.push(await seedContent());
	const systemPages = await ensureSystemPages();
	for (const result of [forms, await seedMenus(), await seedLegalPages(), systemPages ? `${systemPages} system pages` : null]) if (result) results.push(result);

	return results.join('; ') || 'skipped, already has data';
};

export default seed;
