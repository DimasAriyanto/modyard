import type { TModuleSeed } from '@/types/module';
import { uomRepository } from './repository';
import { uomService } from './service';

const BASE = ['Piece', 'Hour', 'Session', 'Package', 'Bottle', 'Day'];

const seed: TModuleSeed = async () => {
	if ((await uomRepository.count()) > 0) return 'skipped, already has data';

	for (const name of BASE) await uomService.create({ name });
	const piece = await uomRepository.findByName('Piece');
	await uomService.create({ name: 'Dozen', base_id: piece!.id, factor: 12 });

	return `${BASE.length + 1} units`;
};

export default seed;
