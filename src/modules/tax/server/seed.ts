import type { TModuleSeed } from '@/types/module';
import { taxRepository } from './repository';
import { taxService } from './service';

const SAMPLES = [
	{ name: 'VAT 11%', rate: 11, is_default: true },
	{ name: 'Zero rated', rate: 0 },
];

const seed: TModuleSeed = async () => {
	if ((await taxRepository.count()) > 0) return 'skipped, already has data';

	for (const sample of SAMPLES) await taxService.create(sample);

	return `${SAMPLES.length} taxes`;
};

export default seed;
