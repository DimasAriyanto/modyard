'use client';

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/libs/toast';
import * as formApi from '@/modules/page-builder/ui/apis/form.api';

/** Downloads the submissions the list is showing, with the same filters, as a CSV file */
export function ExportSubmissionsButton({ formId, filter }: { formId: string; filter: Parameters<typeof formApi.exportSubmissions>[1] }) {
	const [isExporting, setIsExporting] = useState(false);

	const download = async () => {
		setIsExporting(true);
		try {
			const { blob, filename } = await formApi.exportSubmissions(formId, filter);
			const link = document.createElement('a');
			link.href = URL.createObjectURL(blob);
			link.download = filename;
			link.click();
			URL.revokeObjectURL(link.href);
			toast.success('Export ready', { description: `${filename} has been downloaded.` });
		} catch (error) {
			toast.error('Export failed', { description: getErrorMessage(error) });
		} finally {
			setIsExporting(false);
		}
	};

	return (
		<Button type="button" variant="outline" size="sm" onClick={download} disabled={isExporting}>
			{isExporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
			Export CSV
		</Button>
	);
}
