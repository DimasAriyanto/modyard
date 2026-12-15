'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react';

/** A full-screen tool such as a content editor: sidebar kept to icons, no page header or padding */
export type TWorkspace = {
	/** Takes the place of "All apps" at the top of the sidebar */
	back: { label: string; onClick: () => void };
};

export type TAdminLayout = {
	/** The part of the admin with its own sidebar that the current page belongs to, if any */
	area: string | null;
	setWorkspace: (workspace: TWorkspace | null) => void;
};

export const AdminLayoutContext = createContext<TAdminLayout | null>(null);

export const useAdminLayout = () => useContext(AdminLayoutContext);

/** Puts the admin layout in workspace mode for as long as the calling component is on screen */
export function useWorkspace(backLabel: string, onBack: () => void) {
	const setWorkspace = useAdminLayout()?.setWorkspace;
	const latest = useRef(onBack);

	useEffect(() => {
		latest.current = onBack;
	});

	// Before paint, so the normal header never flashes
	useLayoutEffect(() => {
		setWorkspace?.({ back: { label: backLabel, onClick: () => latest.current() } });
		return () => setWorkspace?.(null);
	}, [setWorkspace, backLabel]);
}
