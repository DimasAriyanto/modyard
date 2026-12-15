import type { TModuleWidget } from '@/types/module';
import { ReturnsDueWidget, UnitsOutWidget } from './ui/widgets/rental-widgets';

const widgets: TModuleWidget[] = [
	{ id: 'rental.units-out', area: 'rental', size: 'stat', order: 50, permission: 'menu.rental.view', Component: UnitsOutWidget },
	{ id: 'rental.returns-due', area: 'rental', size: 'panel', order: 30, permission: 'menu.rental.view', Component: ReturnsDueWidget },
];

export default widgets;
