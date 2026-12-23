import Image from 'next/image';
import { isMediaAddress } from '@/contracts/media';
import Link from 'next/link';
import { Mail, MapPin, MessageCircle, Phone, Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icon';
import { getSocialPlatform } from '@/components/social-platforms';
import { cn } from '@/libs/utils';
import { useLocalePath } from '@/providers/locale-path-provider';
import type { TSetting } from '@/contracts';
import type { TSiteFooter, TSiteLink } from '@/types/site';


interface AppFooterProps {
	settings?: TSetting;
	site?: TSiteFooter;
}

const PHONE_ICONS = { phone: Phone, mobile: Smartphone, whatsapp: MessageCircle };

// Digits and the leading plus are what a phone link understands
const dial = (number: string) => number.replace(/[^0-9+]/g, '');

const COLUMNS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-2 sm:grid-cols-3', 'grid-cols-2 sm:grid-cols-4'];

function FooterLink({ item, className }: { item: TSiteLink; className?: string }) {
	if (!item.href) return <span className={cn('text-foreground font-semibold', className)}>{item.title}</span>;

	return (
		<Link href={item.href} {...(item.newTab && { target: '_blank', rel: 'noopener noreferrer' })} className={cn('hover:text-foreground transition-colors', className)}>
			{item.title}
		</Link>
	);
}

export const AppFooter = ({ settings, site }: AppFooterProps) => {
	const t = useTranslations('footer');
	const localize = useLocalePath();
	const appName = settings?.app_name ?? 'App';
	const year = new Date().getFullYear();
	const layout = site?.layout ?? 'columns';
	const centered = layout === 'centered';
	const socialLinks = site?.showSocialLinks === false ? [] : (settings?.social_links ?? []);
	const menu = site?.showMenu ? site.main : [];
	const address = [settings?.address, site?.address].filter(Boolean).join(', ');
	const small: TSiteLink[] = site?.secondary.length
		? site.secondary
		: [
			['/about', t('about')],
			['/contact', t('contactUs')],
			['/terms-of-service', t('terms')],
			['/privacy-policy', t('privacy')],
		].map(([href, title]) => ({ id: href, title, description: '', href: localize(href), newTab: false, mega: false, children: [] }));

	const identity = (tagline: boolean) => (
		<div className={cn('space-y-2', centered && 'flex flex-col items-center')}>
			<div className="flex items-center gap-2">
				{settings?.logo_url && <Image src={settings.logo_url} unoptimized={isMediaAddress(settings.logo_url)} alt={appName} width={28} height={28} className="rounded object-contain" />}
				<span className="font-bold text-lg tracking-tight">{appName}</span>
			</div>
			{tagline && site?.tagline && <p className="text-sm font-medium">{site.tagline}</p>}
			{tagline && settings?.description && <p className="text-sm text-muted-foreground max-w-sm">{settings.description}</p>}
		</div>
	);

	const phones = site?.phones ?? [];
	const hasContact = !!(settings?.contact_email || settings?.contact_phone || phones.length || address);
	const contact = hasContact && (
		<ul className={cn('space-y-2 text-sm text-muted-foreground', centered && 'flex flex-wrap justify-center gap-x-6 gap-y-2 space-y-0')}>
			{settings?.contact_email && (
				<li className="flex items-center gap-2">
					<Mail className="text-primary size-4 shrink-0" />
					<a href={`mailto:${settings.contact_email}`} className="hover:text-foreground transition-colors">{settings.contact_email}</a>
				</li>
			)}
			{settings?.contact_phone && (
				<li className="flex items-center gap-2">
					<Phone className="text-primary size-4 shrink-0" />
					<a href={`tel:${settings.contact_phone}`} className="hover:text-foreground transition-colors">
						{settings.contact_phone}
						{site?.phoneExtension && ` ext. ${site.phoneExtension}`}
					</a>
				</li>
			)}
			{phones.map((phone) => {
				const PhoneIcon = PHONE_ICONS[phone.kind];

				return (
					<li key={phone.kind} className="flex items-center gap-2">
						<PhoneIcon className="text-primary size-4 shrink-0" />
						<a
							href={phone.kind === 'whatsapp' ? `https://wa.me/${dial(phone.number).replace(/^\+/, '').replace(/^0/, '62')}` : `tel:${dial(phone.number)}`}
							className="hover:text-foreground transition-colors"
						>
							{phone.number}
							{phone.extension && ` ext. ${phone.extension}`}
						</a>
					</li>
				);
			})}
			{address && (
				<li className="flex items-start gap-2">
					<MapPin className="text-primary size-4 shrink-0 mt-0.5" />
					<span>{address}</span>
				</li>
			)}
		</ul>
	);

	const social = socialLinks.length > 0 && (
		<div className={cn('flex flex-wrap gap-2', centered && 'justify-center')}>
			{socialLinks.map((link) => {
				const platform = getSocialPlatform(link.platform);
				return (
					<a
						key={`${link.platform}-${link.url}`}
						href={link.url}
						target="_blank"
						rel="noopener noreferrer"
						title={platform.label}
						className="flex items-center justify-center size-9 rounded-full border border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
					>
						<Icon name={platform.icon} className="size-4" />
					</a>
				);
			})}
		</div>
	);

	// The menu columns, with the map beside a single column and below several
	const navigation = (menu.length > 0 || site?.mapUrl) && (
		<div className="flex w-full min-w-0 flex-wrap gap-6">
			{menu.length > 0 && (
				<nav
					aria-label="Footer"
					className={cn('grid min-w-0 content-start gap-6 text-sm text-muted-foreground', COLUMNS[site!.menuColumns], site!.menuColumns > 1 ? 'basis-full' : 'flex-1')}
				>
					{menu.map((item) => (
						<div key={item.id} className="space-y-2">
							<FooterLink item={item} className="block" />
							{item.children.map((child) => <FooterLink key={child.id} item={child} className="block" />)}
						</div>
					))}
				</nav>
			)}
			{site?.mapUrl && (
				<iframe
					src={site.mapUrl}
					title="Map"
					loading="lazy"
					referrerPolicy="no-referrer-when-downgrade"
					className={cn('h-64 min-w-64 rounded-md border border-border bg-background', menu.length > 0 && site.menuColumns === 1 ? 'flex-1' : 'basis-full')}
				/>
			)}
		</div>
	);

	const copyright = site?.showCopyright !== false && (
		<p className="text-xs text-muted-foreground">
			{site?.copyrightText ? `© ${site.copyrightText.replace(/^©\s*/, '')}` : `© ${year} ${appName}. ${t('rights')}`}
		</p>
	);
	const smallLinks = (
		<div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
			{small.map((item) => (
				<FooterLink key={item.id} item={item} />
			))}
		</div>
	);
	const container = 'container mx-auto px-4 md:px-6';

	return (
		<footer className="border-t border-border bg-muted/50">
			{layout === 'columns' && (
				<>
					<div className={cn(container, 'grid gap-10 py-12', navigation && 'lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.5fr)] lg:gap-16')}>
						<div className="space-y-5">
							{identity(true)}
							{social}
							{contact && <div className="border-border max-w-md border-t pt-5">{contact}</div>}
						</div>
						{navigation}
					</div>
					<div className={cn(container, 'border-border flex flex-col gap-3 border-t py-5 sm:flex-row sm:items-center sm:justify-between')}>
						<div>{copyright}</div>
						{smallLinks}
					</div>
				</>
			)}

			{layout === 'compact' && (
				<>
					<div className={cn(container, 'grid items-start gap-10 py-10 md:grid-cols-[auto_minmax(0,1fr)] md:gap-16')}>
						{identity(false)}
						{navigation}
					</div>
					<div className={cn(container, 'border-border flex flex-col gap-4 border-t py-5 md:flex-row md:items-start md:justify-between')}>
						<div className="space-y-3">
							{copyright}
							{smallLinks}
						</div>
						<div className="flex flex-col gap-3 md:items-end">
							{social}
							{contact}
						</div>
					</div>
				</>
			)}

			{centered && (
				<div className={cn(container, 'flex flex-col items-center gap-6 py-12 text-center')}>
					{identity(true)}
					{navigation && <div className="w-full max-w-3xl">{navigation}</div>}
					{social}
					{contact}
					<div className="border-border flex w-full flex-col items-center gap-3 border-t pt-5">
						{copyright}
						{smallLinks}
					</div>
				</div>
			)}
		</footer>
	);
};
