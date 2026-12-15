import { AppDashboard } from '@/features/dashboard';

export default async function Page({ params }: { params: Promise<{ app: string }> }) {
	const { app } = await params;
	return <AppDashboard app={app} />;
}
