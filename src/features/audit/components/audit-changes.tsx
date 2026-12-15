import type { TAuditChanges } from '@/contracts';

const words = (text: string) => text.replace(/_/g, ' ').replace(/^./, (first) => first.toUpperCase());

export const entityLabel = words;

const ACTION_LABELS: Record<string, string> = {
	create: 'Created',
	update: 'Updated',
	delete: 'Deleted',
	access: 'Access changed',
	issued: 'Issued',
	paid: 'Paid',
	void: 'Voided',
};

export const actionLabel = (action: string) => ACTION_LABELS[action] ?? words(action);

/** A value as a person reads it: empty, yes/no, lines as "2 × Service @ 1000", anything else as it is */
export function formatValue(value: unknown): string {
	if (value === null || value === undefined || value === '') return 'empty';
	if (typeof value === 'boolean') return value ? 'yes' : 'no';
	if (Array.isArray(value)) {
		if (!value.length) return 'none';

		return value
			.map((item) =>
				item && typeof item === 'object' && 'name' in item
					? `${(item as { quantity?: number }).quantity ?? 1} × ${(item as { name: string }).name}${'unit_price' in item ? ` @ ${(item as { unit_price: number }).unit_price}` : ''}`
					: typeof item === 'object' ? JSON.stringify(item) : String(item),
			)
			.join(', ');
	}
	if (typeof value === 'object') return JSON.stringify(value);

	return String(value);
}

const isChange = (value: unknown): value is { from: unknown; to: unknown } => !!value && typeof value === 'object' && 'from' in value && 'to' in value;

/** What a log row changed: `field: old → new` for an update, `field: value` for a new or deleted record */
export function AuditChanges({ changes }: { changes: TAuditChanges }) {
	const entries = Object.entries(changes);
	if (!entries.length) return <p className="text-muted-foreground text-sm">No details</p>;

	return (
		<ul className="grid gap-1 text-sm">
			{entries.map(([field, value]) => (
				<li key={field} className="flex flex-wrap gap-x-2">
					<span className="text-muted-foreground">{words(field)}:</span>
					{isChange(value) ? (
						<span>
							<span className="text-muted-foreground line-through">{formatValue(value.from)}</span> → <span className="font-medium">{formatValue(value.to)}</span>
						</span>
					) : (
						<span>{formatValue(value)}</span>
					)}
				</li>
			))}
		</ul>
	);
}
