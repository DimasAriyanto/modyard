import type { TModuleWidget } from '@/types/module';
import { TodayCountWidget, TodayListWidget } from './ui/widgets/appointment-widgets';

const widgets: TModuleWidget[] = [
	{ id: 'appointment.today-count', area: 'appointments', size: 'stat', order: 40, permission: 'menu.appointment.view', Component: TodayCountWidget },
	{ id: 'appointment.today-list', area: 'appointments', size: 'panel', order: 20, permission: 'menu.appointment.view', Component: TodayListWidget },
];

export default widgets;
