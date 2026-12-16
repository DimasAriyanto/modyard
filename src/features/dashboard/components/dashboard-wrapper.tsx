'use client';

import Link from 'next/link';
import { Shield, Users } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuthContext } from '@/contexts/auth-context';
import { APPS, type TAppKey } from '@/constants/apps';
import { useApps } from '@/layouts/admin-layout-components/admin-menu';
import { MODULE_WIDGETS } from '@/modules/_generated/widgets';
import { useUsers } from '@/features/user/hooks/use-user';
import { useRoles } from '@/features/role/hooks/use-role';

/** The tiles of the apps the signed-in user may open */
export const AppLauncher = () => {
	const apps = useApps();

	return (
		<div className="mx-auto w-full max-w-6xl">
			<PageHeader breadcrumbs={[]} title="Apps" description="Pick what you want to work on." />
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{apps.map(({ key, title, description, icon: Icon, href }) => (
					<Link
						key={key}
						href={href}
						className="group flex flex-col gap-3 rounded-xl border bg-card p-5 text-card-foreground shadow-xs transition-colors hover:border-primary hover:bg-accent"
					>
						<div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
							<Icon className="size-6" />
						</div>
						<div>
							<p className="font-semibold">{title}</p>
							<p className="mt-1 text-sm text-muted-foreground">{description}</p>
						</div>
					</Link>
				))}
			</div>
		</div>
	);
};

/** Blocks of one app's modules that the signed-in user may see */
function AppWidgets({ app }: { app: TAppKey }) {
	const { role, permissions } = useAuthContext();
	const visible = MODULE_WIDGETS.filter(
		(widget) => widget.area === app && (role === 'admin' || [widget.permission].flat().some((key) => (permissions ?? []).includes(key))),
	).sort((a, b) => a.order - b.order);
	const stats = visible.filter((widget) => widget.size === 'stat');
	const panels = visible.filter((widget) => widget.size === 'panel');

	return (
		<>
			{stats.length > 0 && (
				<div className="grid auto-rows-min gap-4 md:grid-cols-3">
					{stats.map(({ id, Component }) => <Component key={id} />)}
				</div>
			)}
			{panels.map(({ id, Component }) => <Component key={id} />)}
		</>
	);
}

/** Counts that belong to the Settings app */
function SettingsStats() {
	const { data: usersRes, isLoading: isUsersLoading } = useUsers({ limit: 1 });
	const { data: rolesRes, isLoading: isRolesLoading } = useRoles({ limit: 1 });

	return (
		<div className="grid auto-rows-min gap-4 md:grid-cols-3">
			<StatCard icon={Users} label="Users" value={usersRes?.meta?.pagination?.total ?? 0} isLoading={isUsersLoading} />
			<StatCard icon={Shield} label="Roles" value={rolesRes?.meta?.pagination?.total ?? 0} isLoading={isRolesLoading} />
		</div>
	);
}

/** The dashboard of one app, at `/gundala-admin/d/apps/<app>` */
export const AppDashboard = ({ app }: { app: string }) => {
	const config = app in APPS ? APPS[app as TAppKey] : null;

	if (!config) {
		return <EmptyState title="App not found" description="There is no app with this name." />;
	}

	return (
		<>
			<PageHeader breadcrumbs={[{ label: 'Apps', href: '/gundala-admin/d' }, { label: config.title }]} title={config.title} />
			{app === 'settings' && <SettingsStats />}
			<AppWidgets app={app as TAppKey} />
		</>
	);
};
