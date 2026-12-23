import { redirect } from 'next/navigation';

/** The submissions now sit inside each form; this keeps an old link from ending on an error */
export default function SubmissionsPage() {
	redirect('/gundala-admin/d/forms');
}
