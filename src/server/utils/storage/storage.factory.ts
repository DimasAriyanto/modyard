import { StorageProvider } from './storage.interface';
import { LocalStorageProvider } from './local.storage';
import { S3StorageProvider } from './s3.storage';
import { SupabaseStorageProvider } from './supabase.storage';
import { CloudinaryStorageProvider } from './cloudinary.storage';

export const STORAGE_DRIVERS = ['local', 's3', 'supabase', 'cloudinary'] as const;
export type StorageDriver = (typeof STORAGE_DRIVERS)[number];

/** What a driver needs from the environment before it can reach its storage */
const REQUIRED_ENV: Record<StorageDriver, string[]> = {
	local: [],
	s3: ['AWS_S3_BUCKET', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY'],
	supabase: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
	cloudinary: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
};

const instances = new Map<StorageDriver, StorageProvider>();

/** The driver that new uploads go to */
export function activeStorageDriver(): StorageDriver {
	const driver = process.env.STORAGE_DRIVER ?? 'local';

	return (STORAGE_DRIVERS as readonly string[]).includes(driver) ? (driver as StorageDriver) : 'local';
}

export function isStorageDriver(value: string): value is StorageDriver {
	return (STORAGE_DRIVERS as readonly string[]).includes(value);
}

/** Whether the environment holds what the driver needs, so a file kept there can be reached */
export function isStorageConfigured(driver: StorageDriver) {
	return REQUIRED_ENV[driver].every((name) => Boolean(process.env[name]));
}

/** The storage of the given driver, or of the one that new uploads go to */
export function getStorage(driver: StorageDriver = activeStorageDriver()): StorageProvider {
	const existing = instances.get(driver);
	if (existing) return existing;

	const created = {
		s3: () => new S3StorageProvider(),
		supabase: () => new SupabaseStorageProvider(),
		cloudinary: () => new CloudinaryStorageProvider(),
		local: () => new LocalStorageProvider(),
	}[driver]();
	instances.set(driver, created);

	return created;
}
