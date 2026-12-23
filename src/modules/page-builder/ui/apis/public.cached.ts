/**
 * The public site's reads, kept between visits (see `@/libs/public-cache`). For server components only: the
 * editor and the admin use the plain ones, so they always show the draft and the latest state.
 */
import { cachePublic } from '@/libs/public-cache';
import { getPublicPosts } from './content.api';
import { getPublicCatalogItem, getPublicHomePage, getPublicPage, getPublicPost, getPublicSystemPage } from './page.api';
import { getPublicRedirect } from './redirect.api';
import { getPublicSite } from './site.api';

export const getCachedPublicHomePage = cachePublic('public-home', getPublicHomePage);
export const getCachedPublicPage = cachePublic('public-page', getPublicPage);
export const getCachedPublicSystemPage = cachePublic('public-system-page', getPublicSystemPage);
export const getCachedPublicPost = cachePublic('public-post', getPublicPost);
export const getCachedPublicPosts = cachePublic('public-posts', getPublicPosts);
export const getCachedPublicCatalogItem = cachePublic('public-catalog-item', getPublicCatalogItem);
export const getCachedPublicSite = cachePublic('public-site', getPublicSite);
export const getCachedPublicRedirect = cachePublic('public-redirect', getPublicRedirect);
