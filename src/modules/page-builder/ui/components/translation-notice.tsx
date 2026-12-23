import { Languages } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { getContentLocale } from '@/features/setting/apis/get-content-locale';
import { missingTranslationNotice } from '@/modules/page-builder/ui/translation-notice';

/** Tells the visitor the page they see is not in the language they chose */
export async function TranslationNotice({ pageLocale, kind }: { pageLocale: string; kind: 'page' | 'post' }) {
	const message = missingTranslationNotice(await getContentLocale(), pageLocale, kind);
	if (!message) return null;

	return (
		<div className="mx-auto w-full max-w-6xl px-4 pt-6">
			<Alert>
				<Languages />
				<AlertDescription>{message}</AlertDescription>
			</Alert>
		</div>
	);
}
