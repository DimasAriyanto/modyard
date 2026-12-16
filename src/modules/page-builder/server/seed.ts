import type { TModuleSeed } from '@/types/module';
import { CONTENT_LOCALES, DEFAULT_CONTENT_LOCALE } from '@/i18n/config';
import type { TElementType, TPageBlock, TPageElement, TPageSection } from '../contracts';
import { categoryRepository } from './content-repository';
import { albumService, categoryService, downloadService } from './content-service';
import { formRepository } from './form-repository';
import { formService } from './form-service';
import { LEGAL_PAGES } from './legal-content';
import { pageRepository } from './repository';
import { pageService, postService } from './service';
import { menuRepository } from './site-repository';
import { menuService } from './site-service';

let ids = 0;
const nextId = () => `demo-${++ids}`;

const element = <T extends TElementType>(type: T, content: Extract<TPageElement, { type: T }>['content'], align: 'left' | 'center' = 'left') =>
	({ id: nextId(), type, settings: { align }, content }) as TPageElement;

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

const feature = (title: string, text: string) => [
	element('heading', { text: title, level: 3 }, 'center'),
	element('paragraph', { text }, 'center'),
];

const seedPages = async () => {

	const home = await pageService.create({
		title: 'Beranda',
		slug: 'beranda',
		locale: DEFAULT_CONTENT_LOCALE,
		is_home: true,
		seo_description: 'Contoh halaman depan yang dibuat dengan page builder.',
		document: {
			sections: [
				section({ background: 'primary', padding: 'lg' }, [
					element('badge', { text: 'Data demo' }, 'center'),
					element('heading', { text: 'Selamat datang', level: 1 }, 'center'),
					element('paragraph', { text: 'Halaman ini dibuat dengan page builder. Ubah isinya lewat menu Website, Pages.' }, 'center'),
					element('button', { label: 'Hubungi kami', url: '/contact', variant: 'primary', newTab: false }, 'center'),
				]),
				section(
					{ padding: 'lg' },
					feature('Cepat', 'Susun halaman dari section, kolom, dan elemen.'),
					feature('Aman', 'Perubahan baru terlihat pengunjung setelah dipublish.'),
					feature('Responsif', 'Lebar kolom diatur terpisah untuk desktop, tablet, dan ponsel.'),
				),
				section({ background: 'muted' }, [
					element('heading', { text: 'Pertanyaan umum', level: 2 }, 'center'),
					element('accordion', {
						items: [
							{ title: 'Bagaimana mengganti halaman depan?', text: 'Aktifkan "Home page" pada halaman yang diinginkan, lalu publish.' },
							{ title: 'Apakah draft terlihat pengunjung?', text: 'Tidak. Hanya versi yang sudah dipublish yang tampil.' },
						],
					}),
				]),
			],
		},
	});
	await pageService.publish(home.id);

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

	return '3 pages (home and component showcase published, one draft)';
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

	await formService.create({
		name: 'Contact us',
		locale: 'en',
		fields: [
			{ id: 'name', type: 'text', label: 'Your name', required: true, options: [] },
			{ id: 'email', type: 'email', label: 'Email', required: true, options: [] },
			{ id: 'message', type: 'textarea', label: 'Message', required: true, options: [] },
		],
		submit_label: 'Send message',
		success_message: 'Thank you. We will get back to you soon.',
		notify_email: '',
		is_active: true,
	});

	return 'a contact form';
};

/** The parts are checked apart, so a site that already has pages still gets the demo posts */
const seed: TModuleSeed = async () => {
	const results: string[] = [];
	if ((await pageRepository.count({ type: 'page' })) === 0) results.push(await seedPages());
	if ((await categoryRepository.findAll({})).length === 0) results.push(await seedContent());
	for (const result of [await seedForm(), await seedMenus(), await seedLegalPages()]) if (result) results.push(result);

	return results.join('; ') || 'skipped, already has data';
};

export default seed;
