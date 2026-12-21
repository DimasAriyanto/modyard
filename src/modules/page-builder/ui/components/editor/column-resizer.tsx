'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/libs/utils';
import type { TPageDocument } from '@/modules/page-builder/contracts';
import { neighbourColumn, resizeColumn, type TWidthDevice } from '@/modules/page-builder/ui/document';

/** A width out of 12 as people say it: 1/3, 5/12, Full */
export function partsName(parts: number) {
	if (parts >= 12) return 'Full';
	const divisor = [6, 4, 3, 2].find((candidate) => parts % candidate === 0 && 12 % candidate === 0) ?? 1;

	return `${parts / divisor}/${12 / divisor}`;
}

type TDrag = {
	startX: number;
	/** Width of the column and of its neighbour when the pull began, which stay fixed in total */
	own: number;
	total: number;
	/** How far apart the 12 parts are on the screen, from the row and the space between two columns */
	pitch: number;
	row: DOMRect;
	gap: number;
	x: number;
	y: number;
};

/**
 * The handle on the right edge of the selected column. Pulling it moves the border between this column and the next one,
 * in steps of 1/12, for the screen size that is shown on the canvas. The arrow keys do the same one part at a time.
 */
export function ColumnResizer({ document, columnId, device, onChange }: { document: TPageDocument; columnId: string; device: TWidthDevice; onChange: (document: TPageDocument) => void }) {
	const [drag, setDrag] = useState<TDrag | null>(null);
	const section = document.sections.find((candidate) => candidate.columns.some((column) => column.id === columnId));
	const column = section?.columns.find((candidate) => candidate.id === columnId);
	const neighbour = section && neighbourColumn(section, columnId, device);
	if (!column || !neighbour) return null;

	const own = column.width[device];
	const total = own + neighbour.width[device];

	const begin = (event: React.PointerEvent<HTMLDivElement>) => {
		const columnBox = event.currentTarget.closest<HTMLElement>(`[data-node="${columnId}"]`);
		const next = columnBox?.parentElement?.querySelector<HTMLElement>(`[data-node="${neighbour.id}"]`);
		const rowBox = columnBox?.parentElement;
		if (!columnBox || !next || !rowBox) return;
		event.preventDefault();
		event.stopPropagation();
		event.currentTarget.setPointerCapture(event.pointerId);
		// The column is draggable, and its drag would start from this press
		columnBox.closest<HTMLElement>('[draggable]')?.setAttribute('draggable', 'false');

		const row = rowBox.getBoundingClientRect();
		// Measured on the screen, so a canvas that is shrunk to fit still counts right. Twelve parts and the gaps between them fill the row
		const gap = Math.max(next.getBoundingClientRect().left - columnBox.getBoundingClientRect().right, 0);
		setDrag({ startX: event.clientX, own, total, pitch: (row.width + gap) / 12, row, gap, x: event.clientX, y: event.clientY });
	};

	const move = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!drag) return;
		setDrag({ ...drag, x: event.clientX, y: event.clientY });
		onChange(resizeColumn(document, columnId, device, drag.own + Math.round((event.clientX - drag.startX) / drag.pitch)));
	};

	const end = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!drag) return;
		event.currentTarget.closest<HTMLElement>('[data-node]')?.closest<HTMLElement>('[draggable]')?.setAttribute('draggable', 'true');
		setDrag(null);
	};

	const keys = (event: React.KeyboardEvent) => {
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		event.stopPropagation();
		onChange(resizeColumn(document, columnId, device, own + step));
	};

	return (
		<>
			<div
				role="separator"
				aria-orientation="vertical"
				aria-label={`Width of this column: ${partsName(own)}. Drag, or use the arrow keys`}
				aria-valuemin={1}
				aria-valuemax={total - 1}
				aria-valuenow={own}
				tabIndex={0}
				draggable={false}
				title={`${partsName(own)} of the row. Drag to change`}
				className="group absolute inset-y-0 -right-4 z-20 flex w-4 cursor-col-resize touch-none items-center justify-center outline-none"
				onClick={(event) => event.stopPropagation()}
				onPointerDown={begin}
				onPointerMove={move}
				onPointerUp={end}
				onPointerCancel={end}
				onKeyDown={keys}
			>
				<span className={cn('h-10 max-h-full w-1.5 rounded-full border border-background bg-primary transition-transform group-hover:scale-x-150 group-focus-visible:ring-2 group-focus-visible:ring-ring', drag && 'scale-x-150')} />
			</div>
			{drag &&
				createPortal(
					// Drawn on the page itself, outside the canvas, which may be shrunk: the lines and the label use screen positions
					<div aria-hidden className="pointer-events-none fixed inset-0 z-50">
						{Array.from({ length: 11 }, (_, index) => (
							<span key={index} className={cn('absolute w-px bg-primary/30', index + 1 === own && 'bg-primary/60')} style={{ left: drag.row.left + (index + 1) * drag.pitch - drag.gap / 2, top: drag.row.top, height: drag.row.height }} />
						))}
						<span className="absolute -translate-x-1/2 -translate-y-full rounded-md border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground shadow-md" style={{ left: drag.x, top: drag.y - 12 }}>
							{partsName(own)} | {partsName(total - own)}
						</span>
					</div>,
					window.document.body,
				)}
		</>
	);
}
