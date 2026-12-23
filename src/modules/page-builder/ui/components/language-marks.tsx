'use client';

import { Button } from '@/components/ui/button';
import { Loader2, Plus } from 'lucide-react';
import { CONTENT_LOCALES, type TContentLocale } from '@/contracts';
import { cn } from '@/libs/utils';
import { LOCALE_LABELS } from './shared';

type TLanguageMarksProps<T extends { locale: string }> = {
	versions: T[];
	canManage: boolean;
	busy?: boolean;
	/** Color of the dot, which says what state a version is in */
	dot: (version: T) => string;
	/** What a version is, read on hover and by screen readers */
	describe: (version: T) => string;
	onOpen: (version: T) => void;
	onCreate: (locale: TContentLocale) => void;
};

/** One mark per language: open the version, or make it */
export function LanguageMarks<T extends { locale: string }>({ versions, canManage, busy, dot, describe, onOpen, onCreate }: TLanguageMarksProps<T>) {
	return (
		<div className="flex items-center gap-1.5">
			{CONTENT_LOCALES.map((locale) => {
				const version = versions.find((item) => item.locale === locale);
				if (!version && !canManage) return null;

				const label = version ? `${LOCALE_LABELS[locale]}, ${describe(version)}` : `Create the ${LOCALE_LABELS[locale]} version`;

				return (
					<Button variant={null} size={null}
						key={locale}
						type="button"
						disabled={!canManage || busy}
						title={label}
						aria-label={version ? `Edit ${label}` : label}
						onClick={() => (version ? onOpen(version) : onCreate(locale))}
						className={cn('inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold uppercase', canManage && 'hover:bg-accent', !version && 'text-muted-foreground border-dashed')}
					>
						{locale}
						{version ? <span className={cn('size-1.5 rounded-full', dot(version))} /> : busy ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
					</Button>
				);
			})}
		</div>
	);
}
