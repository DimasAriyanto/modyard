'use client';

import { useState, useEffect, forwardRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { isMediaAddress } from '@/contracts/media';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Menu, X, User, LogOut, ChevronDown, LayoutDashboard, Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useProfile, useLogout } from '@/features/auth/hooks/use-auth';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useLocalePath } from '@/providers/locale-path-provider';
import type { TSetting } from '@/contracts';
import type { TSiteHeader, TSiteLink } from '@/types/site';
import { cn } from '@/libs/utils';
import { SiteButtons, SiteNav, SiteNavList } from './header/site-nav';


// ── Avatar trigger ─────────────────────────────────────────────────────────────

const AvatarTrigger = forwardRef<
	HTMLButtonElement,
	{ name: string; avatarUrl?: string | null } & React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ name, avatarUrl, ...props }, ref) => {
	const initials = name
		.split(' ')
		.slice(0, 2)
		.map((w) => w[0]?.toUpperCase() ?? '')
		.join('');

	return (
		<Button variant={null} size={null}
			ref={ref}
			{...props}
			className="flex items-center gap-2 rounded-full border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus:outline-none"
		>
			<Avatar className="h-7 w-7 shrink-0">
				<AvatarImage src={avatarUrl ?? undefined} alt={name} />
				<AvatarFallback className="rounded-full bg-foreground text-background text-xs font-bold">
					{initials || <User className="size-3" />}
				</AvatarFallback>
			</Avatar>
			<span className="hidden max-w-[120px] truncate xl:block">{name}</span>
			<ChevronDown className="size-3.5 text-muted-foreground" />
		</Button>
	);
});
AvatarTrigger.displayName = 'AvatarTrigger';

// ── Admin dropdown ─────────────────────────────────────────────────────────────

function AdminMenu({ name, avatarUrl, onLogout }: { name: string; avatarUrl?: string | null; onLogout: () => void }) {
	const t = useTranslations('nav');

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<AvatarTrigger name={name} avatarUrl={avatarUrl} />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<DropdownMenuLabel className="flex items-center gap-2 font-normal">
					<Avatar className="h-8 w-8 shrink-0">
						<AvatarImage src={avatarUrl ?? undefined} alt={name} />
						<AvatarFallback className="text-xs font-bold">
							{name.slice(0, 2).toUpperCase()}
						</AvatarFallback>
					</Avatar>
					<span className="min-w-0">
						<p className="text-xs text-muted-foreground">{t('admin')}</p>
						<p className="truncate font-semibold">{name}</p>
					</span>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem asChild>
					<Link href="/gundala-admin/d" className="flex items-center gap-2 cursor-pointer">
						<LayoutDashboard className="size-4" />
						{t('dashboard')}
					</Link>
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					onClick={onLogout}
					className="flex items-center gap-2 text-destructive focus:text-destructive cursor-pointer"
				>
					<LogOut className="size-4" />
					{t('logout')}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

// ── User dropdown ──────────────────────────────────────────────────────────────

function UserMenu({ name, avatarUrl, onLogout }: { name: string; avatarUrl?: string | null; onLogout: () => void }) {
	const t = useTranslations('nav');

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<AvatarTrigger name={name} avatarUrl={avatarUrl} />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<DropdownMenuLabel className="flex items-center gap-2 font-normal">
					<Avatar className="h-8 w-8 shrink-0">
						<AvatarImage src={avatarUrl ?? undefined} alt={name} />
						<AvatarFallback className="text-xs font-bold">
							{name.slice(0, 2).toUpperCase()}
						</AvatarFallback>
					</Avatar>
					<span className="min-w-0">
						<p className="text-xs text-muted-foreground">{t('loggedInAs')}</p>
						<p className="truncate font-semibold">{name}</p>
					</span>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					onClick={onLogout}
					className="flex items-center gap-2 text-destructive focus:text-destructive cursor-pointer"
				>
					<LogOut className="size-4" />
					{t('logout')}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

// ── Brand ──────────────────────────────────────────────────────────────────────

function Brand({ appName, logoUrl, tagline }: { appName: string; logoUrl?: string | null; tagline?: string }) {
	return (
		<span className="flex items-center gap-2">
			{logoUrl && (
				<Image src={logoUrl} unoptimized={isMediaAddress(logoUrl)} alt={appName} width={tagline ? 40 : 28} height={tagline ? 40 : 28} className="rounded object-contain" />
			)}
			<span className="grid">
				<span className="font-bold text-lg leading-tight tracking-tight">{appName}</span>
				{tagline && <span className="text-muted-foreground text-xs">{tagline}</span>}
			</span>
		</span>
	);
}

// ── Main header ────────────────────────────────────────────────────────────────

interface AppHeaderProps {
	settings?: TSetting;
	site?: TSiteHeader;
}

export const AppHeader = ({ settings, site }: AppHeaderProps) => {
	const [mobileOpen, setMobileOpen] = useState(false);
	const [menuAnimating, setMenuAnimating] = useState(false);

	const { data: profileData } = useProfile();
	const { mutate: logout } = useLogout();
	const t = useTranslations('nav');
	const localize = useLocalePath();

	const handleLogout = () => {
		logout(undefined, {
			onSuccess: () => {
				toast.success(t('logoutSuccessTitle'), { description: t('logoutSuccessDescription') });
			},
			onError: () => {
				toast.error(t('logoutErrorTitle'), { description: t('logoutGenericError') });
			},
		});
	};

	const appName = settings?.app_name ?? 'App';

	const [prevMobileOpen, setPrevMobileOpen] = useState(mobileOpen);
	if (mobileOpen !== prevMobileOpen) {
		setPrevMobileOpen(mobileOpen);
		if (!mobileOpen) setMenuAnimating(false);
	}

	useEffect(() => {
		if (mobileOpen) {
			document.body.style.overflow = 'hidden';
			const timer = setTimeout(() => setMenuAnimating(true), 10);
			return () => {
				clearTimeout(timer);
				document.body.style.overflow = 'unset';
			};
		}
		document.body.style.overflow = 'unset';
	}, [mobileOpen]);

	const user = profileData?.data;
	const isAdmin = user?.roles?.some((r) => r.is_admin) ?? false;
	const displayName = user?.email ?? '';
	const avatarUrl = user?.avatar_url;

	const layout = site?.layout ?? 'classic';
	// `stacked` and `centered` give the links a row of their own below the name
	const tiered = layout === 'stacked' || layout === 'centered';
	// With the links beside the name there is less room, so the phone menu stays longer
	const wide = !tiered;
	const middle = layout === 'actions';
	const links: TSiteLink[] = site?.main ?? [];
	const secondary = layout === 'stacked' ? (site?.secondary ?? []) : [];

	const account = user ? (
		isAdmin ? (
			<AdminMenu name={displayName} avatarUrl={avatarUrl} onLogout={handleLogout} />
		) : (
			<UserMenu name={displayName} avatarUrl={avatarUrl} onLogout={handleLogout} />
		)
	) : (
		<>
			<Button variant="outline" asChild size="sm">
				<Link href="/login">{t('login')}</Link>
			</Button>
			<Button asChild size="sm">
				<Link href="/register">{t('register')}</Link>
			</Button>
		</>
	);

	const brand = (
		<Link href={localize('/')} className={cn('shrink-0 hover:opacity-80 transition-opacity', middle && 'lg:justify-self-center')}>
			<Brand appName={appName} logoUrl={settings?.logo_url} tagline={tiered ? site?.tagline : undefined} />
		</Link>
	);
	const actions = (
		<div className={cn('hidden shrink-0 items-center gap-3', wide ? 'lg:flex' : 'md:flex', middle && 'lg:justify-self-end')}>
			{site && <SiteButtons buttons={site.buttons} />}
			{settings?.language_switcher_enabled !== false && <LanguageSwitcher />}
			<ThemeToggle />
			{account}
		</div>
	);

	return (
		<>
			{/* The information bar scrolls away; only the header itself stays */}
			{layout === 'stacked' && (settings?.contact_phone || settings?.contact_email || secondary.length > 0) && (
				<div className="bg-muted text-muted-foreground border-b border-border text-xs">
					<div className="container mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 md:px-6">
						<p className="flex flex-wrap gap-4">
							{settings?.contact_phone && (
								<a href={`tel:${settings.contact_phone}`} className="flex items-center gap-1.5 font-medium">
									<Phone className="size-3.5" />
									{settings.contact_phone}
									{site?.phoneExtension && ` ext. ${site.phoneExtension}`}
								</a>
							)}
							{settings?.contact_email && (
								<a href={`mailto:${settings.contact_email}`} className="flex items-center gap-1.5 font-medium">
									<Mail className="size-3.5" />
									{settings.contact_email}
								</a>
							)}
						</p>
						{secondary.length > 0 && <SiteNav items={secondary} className="hidden gap-4 text-xs md:flex" />}
					</div>
				</div>
			)}
			<header className={cn('z-50 w-full', site?.sticky === false ? 'relative' : 'sticky top-0')}>
				<div className="border-b border-border bg-background/80 backdrop-blur-md">
					<div
						className={cn(
							'container mx-auto flex min-h-16 items-center justify-between gap-4 px-4 md:px-6',
							tiered && 'md:min-h-20',
							middle && 'lg:grid lg:grid-cols-[1fr_auto_1fr]',
						)}
					>
						{middle && <SiteNav items={links} className="hidden gap-x-5 gap-y-1 lg:flex" />}
						{brand}
						{layout === 'classic' && <SiteNav items={links} className="hidden min-w-0 flex-1 justify-end gap-x-5 gap-y-1 lg:flex" />}
						{actions}

						{/* Mobile right */}
						<div className={cn('flex items-center gap-1', wide ? 'lg:hidden' : 'md:hidden')}>
							{settings?.language_switcher_enabled !== false && <LanguageSwitcher />}
							<ThemeToggle />
							<Button
								variant="ghost"
								size="icon"
								aria-label="Menu"
								onClick={() => setMobileOpen(!mobileOpen)}
							>
								{mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
							</Button>
						</div>
					</div>
					{tiered && links.length > 0 && (
						<div className="border-border hidden border-t md:block">
							<SiteNav items={links} className={cn('container mx-auto min-h-11 px-6', layout === 'centered' ? 'justify-center' : 'justify-end')} />
						</div>
					)}
				</div>

			{/* Mobile menu */}
			{mobileOpen && (
				<>
					<div
						className={`${wide ? 'lg:hidden' : 'md:hidden'} fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300 ${menuAnimating ? 'opacity-100' : 'opacity-0'}`}
						onClick={() => setMobileOpen(false)}
					/>
					<div className={cn('fixed inset-0 z-50 pointer-events-none', wide ? 'lg:hidden' : 'md:hidden')}>
						<div
							className={`fixed inset-y-0 right-0 w-full max-w-sm bg-background shadow-2xl pointer-events-auto transition-transform duration-300 ${menuAnimating ? 'translate-x-0' : 'translate-x-full'}`}
						>
							<div className="flex items-center justify-between px-6 py-5 border-b border-border">
								<Brand appName={appName} logoUrl={settings?.logo_url} />
								<Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
									<X className="size-5" />
								</Button>
							</div>

							<div className="h-[calc(100vh-77px)] overflow-y-auto px-6 py-6 space-y-3">
								<SiteNavList items={[...links, ...secondary]} onNavigate={() => setMobileOpen(false)} />
								{site && <SiteButtons buttons={site.buttons} className="h-11 w-full" onNavigate={() => setMobileOpen(false)} />}

								{user ? (
									<>
										{isAdmin && (
											<Button variant="outline" asChild className="w-full justify-start h-11">
												<Link href="/gundala-admin/d" onClick={() => setMobileOpen(false)}>
													<LayoutDashboard className="size-4 mr-2" />
													{t('dashboard')}
												</Link>
											</Button>
										)}
										<Button
											variant="destructive"
											className="w-full h-11"
											onClick={() => {
												setMobileOpen(false);
												handleLogout();
											}}
										>
											<LogOut className="size-4 mr-2" />
											{t('logout')}
										</Button>
									</>
								) : (
									<>
										<Button variant="outline" asChild className="w-full h-11">
											<Link href="/login" onClick={() => setMobileOpen(false)}>{t('login')}</Link>
										</Button>
										<Button asChild className="w-full h-11">
											<Link href="/register" onClick={() => setMobileOpen(false)}>{t('register')}</Link>
										</Button>
									</>
								)}
							</div>
						</div>
					</div>
				</>
			)}
			</header>
		</>
	);
};
