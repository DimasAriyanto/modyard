import { cachePublic } from '@/libs/public-cache';
import { getSettings } from './setting.api';

/** For server components of the public site. Client code and the admin keep using `getSettings` */
export const getCachedSettings = cachePublic('public-settings', getSettings);
