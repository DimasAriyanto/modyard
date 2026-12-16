/** Items another module offers, as cards */
import type { TCatalogItem } from '@/contracts/catalog';
import { formatCurrency } from '@/libs/currency';
import { cn } from '@/libs/utils';
import type { TPageBlock } from '@/modules/page-builder/contracts';
import { ButtonLink, Picture } from './parts';

type TCatalogBlock = Extract<TPageBlock, { type: 'catalog' }>;

export function CatalogCards({ block, items }: { block: TCatalogBlock; items: TCatalogItem[] }) {
	return (
		<div className={cn('grid gap-6 @xl:grid-cols-2', { 2: '', 3: '@3xl:grid-cols-3', 4: '@3xl:grid-cols-4' }[block.columns])}>
			{items.map((item) => (
				<article key={item.id} className="flex flex-col overflow-hidden rounded-lg border border-current/15">
					{item.image_url && <Picture src={item.image_url} alt={item.name} className="aspect-[4/3] w-full object-cover" />}
					<div className="flex flex-1 flex-col gap-2 p-4">
						<h3 className="font-semibold">{item.name}</h3>
						{item.description && <p className="line-clamp-4 text-sm whitespace-pre-line opacity-80">{item.description}</p>}
						<div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
							{block.showPrice && (
								<p className="font-semibold">
									{formatCurrency(item.price)}
									{item.unit && <span className="text-sm font-normal opacity-70"> / {item.unit}</span>}
								</p>
							)}
							{block.buttonLabel && <ButtonLink label={block.buttonLabel} url={block.buttonUrl} />}
						</div>
					</div>
				</article>
			))}
		</div>
	);
}
