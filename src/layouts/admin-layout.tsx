'use client';

import Link from 'next/link';
import { useMemo, useState, type PropsWithChildren } from 'react';
import { AppSidebar } from '@/layouts/admin-layout-components/admin-sidebar';
import { useAdminMenu } from '@/layouts/admin-layout-components/admin-menu';
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AdminLayoutContext, type TWorkspace } from '@/contexts/admin-layout-context';
import { ErrorBoundaries } from '@/providers/error-provider';
import { ErrorContent } from '@/components/error-content';
import { ErrorScreen } from '@/components/error-screen';
import { cn } from '@/libs/utils';
import { MODULE_HEADER } from '@/modules/_generated/header';

/** What installed modules add to the right of the header */
function HeaderItems() {
	if (MODULE_HEADER.length === 0) return null;

	return (
		<div className="ml-auto flex items-center gap-2">
			{MODULE_HEADER.map((Item, index) => (
				<Item key={index} />
			))}
		</div>
	);
}

function AreaHeader({ heading, home, title }: { heading: string; home: string; title: string }) {
	return (
		<header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
			<SidebarTrigger className="-ml-1" />
			<Separator orientation="vertical" className="mr-2 h-4!" />
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem className="hidden md:inline-flex">
						<BreadcrumbLink asChild>
							<Link href="/gundala-admin/d">Admin Portal</Link>
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator className="hidden md:block" />
					<BreadcrumbItem className="hidden md:inline-flex">
						<BreadcrumbLink asChild>
							<Link href={home}>{heading}</Link>
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator className="hidden md:block" />
					<BreadcrumbItem>
						<BreadcrumbPage>{title}</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>
			<HeaderItems />
		</header>
	);
}

export const AdminLayout = ({ children }: PropsWithChildren) => {
	const { area } = useAdminMenu();
	const [open, setOpen] = useState(true);
	const [workspace, setWorkspace] = useState<TWorkspace | null>(null);
	const areaName = area?.name ?? null;
	const layout = useMemo(() => ({ area: areaName, setWorkspace }), [areaName]);

	return (
		<ErrorBoundaries ErrorContent={ErrorScreen}>
			<AdminLayoutContext value={layout}>
				{/* A workspace keeps the sidebar to icons without forgetting how the user had it */}
				<SidebarProvider
					open={workspace ? false : open}
					onOpenChange={workspace ? () => {} : setOpen}
					className={cn(workspace && 'h-dvh min-h-0 overflow-hidden')}
				>
					<AppSidebar workspace={workspace} />
					<SidebarInset className={cn('min-w-0', workspace && 'min-h-0 overflow-hidden')}>
						{!workspace &&
							(area ? (
								<AreaHeader heading={area.heading} home={area.home} title={area.current.title} />
							) : (
								<header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
									<div className="flex items-center gap-2 px-4">
										<SidebarTrigger className="-ml-1" />
									</div>
									<div className="ml-auto pr-4">
										<HeaderItems />
									</div>
								</header>
							))}
						{/* A workspace lays its own panels side by side */}
						<div className={cn('flex flex-1', workspace ? 'min-h-0' : cn('flex-col gap-4', area ? 'px-4 py-8' : 'p-4 pt-0'))}>
							<ErrorBoundaries ErrorContent={ErrorContent}>{children}</ErrorBoundaries>
						</div>
					</SidebarInset>
				</SidebarProvider>
			</AdminLayoutContext>
		</ErrorBoundaries>
	);
};
