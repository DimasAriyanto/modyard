import type { TModuleWidget } from '@/types/module';
import { ReceivedThisMonthWidget } from './ui/widgets/payment-widgets';

const widgets: TModuleWidget[] = [
	{ id: 'payment.received-this-month', area: 'invoicing', size: 'stat', order: 30, permission: 'menu.payment.view', Component: ReceivedThisMonthWidget },
];

export default widgets;
