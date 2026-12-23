const LANGUAGE_NAMES: Record<string, Record<string, string>> = {
	en: { en: 'English', id: 'Indonesian' },
	id: { en: 'bahasa Inggris', id: 'bahasa Indonesia' },
};

/** What a visitor reads when the page is only there in another language; `null` when it is in theirs */
export function missingTranslationNotice(visitorLocale: string, pageLocale: string, kind: 'page' | 'post'): string | null {
	if (visitorLocale === pageLocale) return null;

	const names = LANGUAGE_NAMES[visitorLocale] ?? LANGUAGE_NAMES.en;
	const wanted = names[visitorLocale] ?? visitorLocale;
	const shown = names[pageLocale] ?? pageLocale;

	if (visitorLocale === 'id') return `${kind === 'post' ? 'Artikel' : 'Halaman'} ini belum tersedia dalam ${wanted}. Anda membaca versi ${shown}.`;

	return `This ${kind} is not available in ${wanted} yet. You are reading the ${shown} version.`;
}
