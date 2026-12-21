import type { TFlowFields } from '@/modules/page-builder/contracts';

type TDevice = 'desktop' | 'tablet' | 'mobile';
export type TFlowSource = TFlowFields & { tablet?: TFlowFields; mobile?: TFlowFields };

const pick = ({ flow, spacing, justify, itemsAlign, wrap }: TFlowFields): TFlowFields => ({ flow, spacing, justify, itemsAlign, wrap });

/** What a screen lays out: the desktop values, then the tablet ones laid over them, then the mobile ones. Missing values stay missing */
export function flowFor(source: TFlowSource | undefined, device: TDevice): TFlowFields {
	const desktop = pick(source ?? {});
	if (device === 'desktop') return desktop;

	const tablet = { ...desktop, ...definedOnly(source?.tablet) };
	return device === 'tablet' ? tablet : { ...tablet, ...definedOnly(source?.mobile) };
}

const definedOnly = (fields: TFlowFields | undefined): TFlowFields => Object.fromEntries(Object.entries(fields ?? {}).filter(([, value]) => value !== undefined));

/** Sets values for one screen. Desktop takes them as the base; tablet and mobile keep them as their own */
export function setFlowFor<T extends TFlowSource>(source: T, device: TDevice, changes: TFlowFields): T {
	if (device === 'desktop') return { ...source, ...changes };

	return { ...source, [device]: { ...source[device], ...changes } };
}

/** Whether a tablet or a mobile has laid out its elements differently from the larger screen */
export const hasFlowOverride = (source: TFlowSource | undefined, device: TDevice) => device !== 'desktop' && Object.keys(definedOnly(source?.[device])).length > 0;

/** Takes a tablet or a mobile back to what the larger screen does */
export function clearFlowFor<T extends TFlowSource>(source: T, device: TDevice): T {
	if (device === 'desktop') return source;

	return Object.fromEntries(Object.entries(source).filter(([key]) => key !== device)) as T;
}
