'use client';

import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/libs/toast';
import { cn } from '@/libs/utils';
import { MAX_STOCK_QUERY_LENGTH, STOCK_SERVICE_NAME, type TStockPhoto } from '@/contracts/stock-photo';
import { useStockSearch } from '../hooks/use-media';

interface StockPhotoBrowserProps {
	selected: TStockPhoto | null;
	onSelect: (photo: TStockPhoto | null) => void;
}

/** Looks for free photos by words. The photos stay on the photo service; the page points to them */
export function StockPhotoBrowser({ selected, onSelect }: StockPhotoBrowserProps) {
	const [draft, setDraft] = useState('');
	const [query, setQuery] = useState('');
	const [page, setPage] = useState(1);
	const { data: response, isFetching, error } = useStockSearch(query, page);
	const data = response?.data;

	const search = (event: React.FormEvent) => {
		event.preventDefault();
		event.stopPropagation();
		setPage(1);
		setQuery(draft.trim());
	};

	return (
		<div className="grid gap-4">
			<form onSubmit={search} className="flex gap-2">
				<Input value={draft} maxLength={MAX_STOCK_QUERY_LENGTH} onChange={(event) => setDraft(event.target.value)} placeholder="Search photos, for example: office, mountain" aria-label="Search photos" />
				<Button type="submit" variant="outline" disabled={!draft.trim()}>
					<Search />
					Search
				</Button>
			</form>

			{error ? (
				<p role="alert" className="text-destructive text-sm">
					{getErrorMessage(error)}
				</p>
			) : !query ? (
				<EmptyState title="Search for a photo" description={`Free photos from ${STOCK_SERVICE_NAME}. The name of the photographer is shown on the page.`} />
			) : isFetching && !data ? (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
					{Array.from({ length: 8 }, (_, index) => (
						<Skeleton key={index} className="aspect-4/3 w-full" />
					))}
				</div>
			) : !data?.photos.length ? (
				<EmptyState title="No photos found" description="Try other words." />
			) : (
				<>
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
						{data.photos.map((photo) => {
							const chosen = selected?.id === photo.id;

							return (
								<div key={photo.id} className="grid content-start gap-1">
									<Button
										type="button"
										variant={null}
										size={null}
										onClick={() => onSelect(chosen ? null : photo)}
										aria-pressed={chosen}
										className={cn('bg-muted relative aspect-4/3 h-auto w-full overflow-hidden rounded-md border-2 p-0', chosen ? 'border-primary' : 'border-transparent')}
									>
										{/* The photo service's own address, which next/image would have to be told about */}
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img src={photo.thumb} alt={photo.description} loading="lazy" className="size-full object-cover" />
										{chosen && (
											<span className="bg-primary text-primary-foreground absolute top-1 right-1 rounded-full p-0.5">
												<Check className="size-3.5" />
											</span>
										)}
									</Button>
									<p className="text-muted-foreground truncate text-xs">
										Photo by{' '}
										<a href={photo.author_url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground underline">
											{photo.author_name}
										</a>{' '}
										on {STOCK_SERVICE_NAME}
									</p>
								</div>
							);
						})}
					</div>
					<div className="flex items-center justify-between">
						<Button type="button" variant="outline" size="sm" disabled={page <= 1 || isFetching} onClick={() => setPage(page - 1)}>
							Previous
						</Button>
						<span className="text-muted-foreground text-xs">
							Page {page} of {data.total_pages}
						</span>
						<Button type="button" variant="outline" size="sm" disabled={page >= data.total_pages || isFetching} onClick={() => setPage(page + 1)}>
							Next
						</Button>
					</div>
				</>
			)}
		</div>
	);
}
