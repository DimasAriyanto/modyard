import { MODULE_NOT_FOUND } from '@/modules/_generated/not-found';
import { ErrorNotFound } from '@/components/error-not-found';

/** Inside the public layout, so the visitor keeps the header and footer. Next answers it with status 404 */
export default async function LandingNotFound() {
	return (await MODULE_NOT_FOUND?.()) ?? <ErrorNotFound isPage={false} />;
}
