import { Fragment } from 'react';
import Link from 'next/link';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { getAppUrl, toJsonLdScript } from '@/libs/seo';
import type { TCrumb } from '@/modules/page-builder/ui/breadcrumb-trail';

/** The structured data search engines read to show the trail under the result */
export function breadcrumbJsonLd(trail: TCrumb[], currentPath: string) {
	const base = getAppUrl().replace(/\/$/, '');

	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: trail.map((crumb, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: crumb.title,
			item: `${base}${crumb.href ?? currentPath}`,
		})),
	};
}

export function PublicBreadcrumb({ trail, currentPath }: { trail: TCrumb[]; currentPath: string }) {
	if (trail.length < 2) return null;

	return (
		<div className="mx-auto w-full max-w-6xl px-4 pt-6">
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLdScript(breadcrumbJsonLd(trail, currentPath)) }} />
			<Breadcrumb>
				<BreadcrumbList>
					{trail.map((crumb, index) => (
						<Fragment key={`${index}-${crumb.title}`}>
							{index > 0 && <BreadcrumbSeparator />}
							<BreadcrumbItem>
								{crumb.href ? (
									<BreadcrumbLink asChild>
										<Link href={crumb.href}>{crumb.title}</Link>
									</BreadcrumbLink>
								) : (
									<BreadcrumbPage>{crumb.title}</BreadcrumbPage>
								)}
							</BreadcrumbItem>
						</Fragment>
					))}
				</BreadcrumbList>
			</Breadcrumb>
		</div>
	);
}
