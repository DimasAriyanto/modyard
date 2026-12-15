import type { TModuleWidget } from '@/types/module';
import { OutstandingWidget, OverdueListWidget, OverdueWidget } from './ui/widgets/invoice-widgets';

const widgets: TModuleWidget[] = [
	{ id: 'invoice.outstanding', area: 'invoicing', size: 'stat', order: 10, permission: 'menu.invoice.view', Component: OutstandingWidget },
	{ id: 'invoice.overdue', area: 'invoicing', size: 'stat', order: 20, permission: 'menu.invoice.view', Component: OverdueWidget },
	{ id: 'invoice.overdue-list', area: 'invoicing', size: 'panel', order: 10, permission: 'menu.invoice.view', Component: OverdueListWidget },
];

export default widgets;
